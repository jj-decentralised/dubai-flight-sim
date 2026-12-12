import * as THREE from 'three';
import { AIRCRAFT_SPECS, AircraftId, AircraftSpec } from '../aircraft/aircraftModels';
import { SpawnPreset, latLonToWorld } from '../world/geo';

export interface FlightControls {
  pitch: number; // -1 (nose down) to +1 (nose up)
  roll: number;  // -1 (left bank) to +1 (right bank)
  yaw: number;   // -1 (left rudder) to +1 (right rudder)
  throttleDelta: number; // -1, 0, +1
  brakes: boolean;
  autoLevel: boolean;
}

export class FlightPhysics {
  public spec: AircraftSpec;
  public position = new THREE.Vector3();
  public velocity = new THREE.Vector3();
  public quaternion = new THREE.Quaternion();

  public throttle = 0.0; // 0..1
  public flaps = 0;      // 0, 1 (15°), 2 (30°)
  public gearDown = true;
  public onGround = true;

  // Live telemetry
  public airspeedMs = 0;
  public airspeedKt = 0;
  public mach = 0;
  public altitudeFt = 0;
  public vsiFpm = 0;
  public headingDeg = 300;
  public pitchDeg = 0;
  public rollDeg = 0;
  public aoaDeg = 0;
  public gLoad = 1.0;
  public stalling = false;
  public overspeed = false;

  public lastTouchdownMsg: { text: string; color: string; timer: number } | null = null;

  private angVel = new THREE.Vector3(); // local pitch, yaw, roll rates
  private prevVelY = 0;
  private wasOnGround = true;

  constructor(aircraftId: AircraftId, spawn: SpawnPreset) {
    this.spec = AIRCRAFT_SPECS[aircraftId];
    this.reset(aircraftId, spawn);
  }

  public reset(aircraftId: AircraftId, spawn: SpawnPreset) {
    this.spec = AIRCRAFT_SPECS[aircraftId];
    const p = latLonToWorld(spawn.lat, spawn.lon);
    const startY = spawn.onGround ? this.spec.gearHeightM : Math.max(this.spec.gearHeightM + 10, spawn.altMeters);
    this.position.set(p.x, startY, p.z);

    // Heading 0 = North (-Z), 90 = East (+X), 300 = WNW
    const yawRad = -(spawn.headingDeg * Math.PI) / 180;
    this.quaternion.setFromEuler(new THREE.Euler(0, yawRad, 0, 'YXZ'));

    const speedMs = spawn.speedKnots * 0.514444;
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.quaternion);
    this.velocity.copy(forward).multiplyScalar(speedMs);

    this.onGround = spawn.onGround;
    this.wasOnGround = spawn.onGround;
    this.gearDown = spawn.onGround || !this.spec.retractableGear || spawn.id === 'dxb_approach';
    this.flaps = spawn.id === 'dxb_approach' ? 2 : spawn.onGround ? 1 : 0;
    this.throttle = spawn.onGround ? 0.0 : spawn.id === 'dxb_approach' ? 0.42 : 0.72;
    this.angVel.set(0, 0, 0);
    this.lastTouchdownMsg = null;
    this.updateTelemetry(0.016);
  }

  public cycleFlaps() {
    this.flaps = (this.flaps + 1) % 3;
  }

  public toggleGear() {
    if (!this.spec.retractableGear) return;
    if (this.onGround) return;
    this.gearDown = !this.gearDown;
  }

  public update(dt: number, ctrl: FlightControls) {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));

    // Smooth throttle control
    if (ctrl.throttleDelta !== 0) {
      this.throttle = Math.max(0, Math.min(1, this.throttle + ctrl.throttleDelta * 0.42 * safeDt));
    }

    if (this.lastTouchdownMsg) {
      this.lastTouchdownMsg.timer -= safeDt;
      if (this.lastTouchdownMsg.timer <= 0) this.lastTouchdownMsg = null;
    }

    // Aircraft local axes in world space
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.quaternion).normalize();
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.quaternion).normalize();
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.quaternion).normalize();

    const speed = this.velocity.length();
    const speedKt = speed * 1.94384;
    const controlAuthority = Math.min(1, Math.max(0.18, speedKt / Math.max(40, this.spec.stallSpeedKt * 0.85)));

    // 1. Rotational Dynamics (Pitch, Roll, Yaw with smooth aerodynamic damping)
    let targetPitchRate = ctrl.pitch * this.spec.pitchRate * controlAuthority;
    let targetRollRate = -ctrl.roll * this.spec.rollRate * controlAuthority;
    let targetYawRate = -ctrl.yaw * this.spec.yawRate * (this.onGround ? 0.9 : controlAuthority);

    // Auto-level wing leveler (L key)
    if (ctrl.autoLevel && !this.onGround) {
      const euler = new THREE.Euler().setFromQuaternion(this.quaternion, 'YXZ');
      targetRollRate = -euler.z * 2.2;
      targetPitchRate = -euler.x * 1.6;
    }

    // Coordinated bank-to-turn natural yaw coupling (just like real planes!)
    if (!this.onGround && speed > 15) {
      const bankSin = Math.max(-0.85, Math.min(0.85, -right.y));
      targetYawRate += bankSin * 0.42 * (120 / Math.max(60, speedKt));
    }

    // On ground: prevent rolling into runway, allow gentle rotation pitch-up only near Vr
    if (this.onGround) {
      const euler = new THREE.Euler().setFromQuaternion(this.quaternion, 'YXZ');
      targetRollRate = -euler.z * 8;
      if (speedKt < this.spec.stallSpeedKt * 0.72 && targetPitchRate > 0) {
        targetPitchRate = 0;
      }
      if (euler.x < -0.02 && targetPitchRate < 0) targetPitchRate = 0;
      if (euler.x > 0.24 && targetPitchRate > 0) targetPitchRate = 0;
    }

    // Stall nose-drop tendency
    if (!this.onGround && speedKt < this.spec.stallSpeedKt * (1 - this.flaps * 0.08)) {
      this.stalling = true;
      targetPitchRate -= 0.35;
    } else {
      this.stalling = false;
    }

    const damp = Math.min(1, safeDt * 6.5);
    this.angVel.x += (targetPitchRate - this.angVel.x) * damp;
    this.angVel.y += (targetYawRate - this.angVel.y) * damp;
    this.angVel.z += (targetRollRate - this.angVel.z) * damp;

    const dq = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(this.angVel.x * safeDt, this.angVel.y * safeDt, this.angVel.z * safeDt, 'YXZ'),
    );
    this.quaternion.multiply(dq).normalize();

    // Recompute local axes after rotation
    forward.set(0, 0, -1).applyQuaternion(this.quaternion).normalize();
    up.set(0, 1, 0).applyQuaternion(this.quaternion).normalize();
    right.set(1, 0, 0).applyQuaternion(this.quaternion).normalize();

    // 2. Aerodynamic Forces (Real Air Density, AoA Lift, Induced & Parasitic Drag, Thrust, Gravity)
    const altM = Math.max(0, this.position.y - this.spec.gearHeightM);
    const rho = 1.225 * Math.exp(-altM / 8500);
    const qDyn = 0.5 * rho * speed * speed;

    // Angle of Attack (angle between aircraft forward axis and velocity vector)
    const velForward = this.velocity.dot(forward);
    const velUp = this.velocity.dot(up);
    const aoaRad = speed > 5 ? Math.atan2(-velUp, Math.max(5, velForward)) : 0;
    this.aoaDeg = THREE.MathUtils.radToDeg(aoaRad);

    // Lift coefficient (clamped around stall AoA ~16°)
    const clampedAoa = Math.max(-0.28, Math.min(0.28, aoaRad));
    const flapLift = this.flaps * 0.26;
    const baseTrimCL = 0.26; // natural level-flight airfoil camber
    let cL = baseTrimCL + clampedAoa * 4.4 + flapLift;
    if (Math.abs(aoaRad) > 0.30) cL *= 0.55; // Stall drop-off

    // Ground effect bonus within 15m of runway
    const groundEffect = altM < 15 ? 1 + (1 - altM / 15) * 0.14 : 1;
    const liftMag = qDyn * this.spec.wingAreaM2 * cL * groundEffect;
    // Clamp lift so supersonic jets don't explode numerically
    const maxLift = this.spec.massKg * 9.81 * 7.5;
    const liftForce = up.clone().multiplyScalar(Math.max(-maxLift, Math.min(maxLift, liftMag)));

    // Drag (parasitic + induced + flaps + landing gear)
    const cD0 = 0.022 + this.flaps * 0.018 + (this.gearDown ? 0.016 : 0);
    const cDi = (cL * cL) * 0.055;
    const dragMag = qDyn * this.spec.wingAreaM2 * (cD0 + cDi);
    const dragForce = speed > 0.1 ? this.velocity.clone().normalize().multiplyScalar(-dragMag) : new THREE.Vector3();

    // Engine Thrust (scales slightly with air density)
    const thrustForce = forward.clone().multiplyScalar(this.throttle * this.spec.maxThrustN * Math.max(0.35, rho / 1.225));

    // Gravity
    const gravityForce = new THREE.Vector3(0, -this.spec.massKg * 9.81, 0);

    // Side-slip weathervane restoring force (keeps aircraft tracking cleanly through air!)
    const sideVel = this.velocity.dot(right);
    const sideForce = right.clone().multiplyScalar(-sideVel * this.spec.massKg * (this.onGround ? 3.5 : 1.4));

    const totalForce = new THREE.Vector3()
      .add(thrustForce)
      .add(liftForce)
      .add(dragForce)
      .add(gravityForce)
      .add(sideForce);

    // Wheel rolling friction & brakes when on ground
    if (this.onGround && speed > 0.05) {
      const frictionCoeff = ctrl.brakes ? 0.55 : 0.018;
      const frictionForce = this.velocity.clone().normalize().multiplyScalar(-this.spec.massKg * 9.81 * frictionCoeff);
      totalForce.add(frictionForce);
    }

    const accel = totalForce.divideScalar(this.spec.massKg);
    this.prevVelY = this.velocity.y;
    this.velocity.addScaledVector(accel, safeDt);

    // Cap max speed gently near Vne
    const maxMs = this.spec.maxSpeedKt * 0.514444;
    if (this.velocity.length() > maxMs) {
      this.velocity.setLength(maxMs);
      this.overspeed = true;
    } else {
      this.overspeed = false;
    }

    // Integrate position
    this.position.addScaledVector(this.velocity, safeDt);

    // Ground & Runway Collision / Touchdown Physics
    const groundY = this.gearDown ? this.spec.gearHeightM : 1.8;
    if (this.position.y <= groundY) {
      this.position.y = groundY;
      if (!this.wasOnGround) {
        const vsFpm = Math.abs(this.prevVelY * 196.85);
        if (vsFpm < 180) {
          this.lastTouchdownMsg = { text: `🧈 BUTTER TOUCHDOWN! (-${Math.round(vsFpm)} fpm)`, color: '#4ade80', timer: 4.5 };
        } else if (vsFpm < 420) {
          this.lastTouchdownMsg = { text: `✈️ SMOOTH LANDING (-${Math.round(vsFpm)} fpm)`, color: '#38bdf8', timer: 4.5 };
        } else if (vsFpm < 750) {
          this.lastTouchdownMsg = { text: `⚠️ FIRM LANDING (-${Math.round(vsFpm)} fpm)`, color: '#facc15', timer: 4.5 };
        } else {
          this.lastTouchdownMsg = { text: `💥 HARD LANDING (-${Math.round(vsFpm)} fpm)`, color: '#f87171', timer: 4.5 };
        }
      }
      if (this.velocity.y < 0) this.velocity.y = 0;
      this.onGround = true;
      // Stop creeping at near-zero brake speed
      if (ctrl.brakes && this.velocity.length() < 1.2 && this.throttle < 0.05) {
        this.velocity.set(0, 0, 0);
      }
    } else {
      this.onGround = false;
    }
    this.wasOnGround = this.onGround;

    this.updateTelemetry(safeDt);
  }

  private updateTelemetry(dt: number) {
    this.airspeedMs = this.velocity.length();
    this.airspeedKt = this.airspeedMs * 1.94384;
    this.mach = this.airspeedMs / 340.3;
    this.altitudeFt = Math.max(0, (this.position.y - this.spec.gearHeightM) * 3.28084);
    this.vsiFpm = this.velocity.y * 196.85;

    const euler = new THREE.Euler().setFromQuaternion(this.quaternion, 'YXZ');
    this.pitchDeg = THREE.MathUtils.radToDeg(euler.x);
    this.rollDeg = -THREE.MathUtils.radToDeg(euler.z);
    let hdg = -THREE.MathUtils.radToDeg(euler.y) % 360;
    if (hdg < 0) hdg += 360;
    this.headingDeg = hdg;

    const accelY = (this.velocity.y - this.prevVelY) / Math.max(0.01, dt);
    this.gLoad = Math.max(-2, Math.min(9, 1 + accelY / 9.81));
  }
}
