import { AIRCRAFT_SPECS, AircraftId } from '../aircraft/aircraftModels';
import { FlightPhysics } from '../sim/flightPhysics';
import { DUBAI_WAYPOINTS, SPAWN_PRESETS, latLonToWorld, worldToLatLon } from '../world/geo';

export type TimeOfDay = 'day' | 'sunset' | 'night';

export class CockpitHUD {
  private compassCtx: CanvasRenderingContext2D;
  private g1000Ctx: CanvasRenderingContext2D;
  private mfdCtx: CanvasRenderingContext2D;
  private hudCtx: CanvasRenderingContext2D;

  public selectedAircraft: AircraftId = 'a380';
  public selectedSpawnId = 'burj_khalifa';
  public selectedTime: TimeOfDay = 'day';

  public onLaunch?: (aircraft: AircraftId, spawnId: string, time: TimeOfDay) => void;
  public onTeleport?: (spawnId: string) => void;

  constructor() {
    this.compassCtx = (document.getElementById('compass-canvas') as HTMLCanvasElement).getContext('2d')!;
    this.g1000Ctx = (document.getElementById('g1000-canvas') as HTMLCanvasElement).getContext('2d')!;
    this.mfdCtx = (document.getElementById('mfd-canvas') as HTMLCanvasElement).getContext('2d')!;
    this.hudCtx = (document.getElementById('pfd-hud-canvas') as HTMLCanvasElement).getContext('2d')!;
    this.initPreFlightScreen();
  }

  private initPreFlightScreen() {
    const aGrid = document.getElementById('aircraft-grid')!;
    aGrid.innerHTML = '';
    for (const spec of Object.values(AIRCRAFT_SPECS)) {
      const card = document.createElement('div');
      card.className = `pf-option${spec.id === this.selectedAircraft ? ' selected' : ''}`;
      card.innerHTML = `
        <div class="pf-opt-tag">${spec.role.toUpperCase()}</div>
        <div class="pf-opt-title">${spec.name}</div>
        <div class="pf-opt-desc">${spec.tagline}</div>
        <div class="pf-opt-stats">Wingspan ${spec.wingspanM}m · Cruise ${spec.cruiseSpeedKt} kt · Max ${spec.maxSpeedKt} kt</div>
      `;
      card.addEventListener('click', () => {
        this.selectedAircraft = spec.id;
        aGrid.querySelectorAll('.pf-option').forEach((el) => el.classList.remove('selected'));
        card.classList.add('selected');
      });
      aGrid.appendChild(card);
    }

    const sGrid = document.getElementById('spawn-grid')!;
    sGrid.innerHTML = '';
    for (const sp of SPAWN_PRESETS) {
      const card = document.createElement('div');
      card.className = `pf-option${sp.id === this.selectedSpawnId ? ' selected' : ''}`;
      card.innerHTML = `
        <div class="pf-opt-tag">${sp.onGround ? 'RUNWAY DEPARTURE' : `AIRBORNE · ${Math.round(sp.altMeters * 3.28)} FT`}</div>
        <div class="pf-opt-title">${sp.title}</div>
        <div class="pf-opt-desc">${sp.subtitle}</div>
      `;
      card.addEventListener('click', () => {
        this.selectedSpawnId = sp.id;
        sGrid.querySelectorAll('.pf-option').forEach((el) => el.classList.remove('selected'));
        card.classList.add('selected');
      });
      sGrid.appendChild(card);
    }

    document.querySelectorAll<HTMLButtonElement>('.pf-time-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.pf-time-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.selectedTime = btn.dataset.time as TimeOfDay;
      });
    });

    document.getElementById('btn-fly-now')!.addEventListener('click', () => {
      this.onLaunch?.(this.selectedAircraft, this.selectedSpawnId, this.selectedTime);
    });

    document.querySelectorAll<HTMLButtonElement>('.tp-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.onTeleport?.(btn.dataset.spawn!);
      });
    });
  }

  public showHUD(aircraftName: string) {
    document.getElementById('preflight-screen')!.classList.add('hidden');
    document.getElementById('hud')!.classList.remove('hidden');
    document.getElementById('hud-aircraft')!.textContent = aircraftName.toUpperCase();
  }

  public showPreFlight() {
    document.getElementById('preflight-screen')!.classList.remove('hidden');
    document.getElementById('hud')!.classList.add('hidden');
  }

  public update(phys: FlightPhysics, brakes: boolean, showCenterHud: boolean) {
    const gps = worldToLatLon(phys.position.x, phys.position.z);
    document.getElementById('hud-gps')!.textContent = `${gps.lat.toFixed(4)}°N ${gps.lon.toFixed(4)}°E`;

    // Pedestal systems
    const thrPct = Math.round(phys.throttle * 100);
    document.getElementById('thr-bar-fill')!.style.width = `${thrPct}%`;
    document.getElementById('sys-thr-val')!.textContent = `${thrPct}%`;
    document.getElementById('sys-flaps')!.textContent = phys.flaps === 0 ? 'UP 0°' : phys.flaps === 1 ? 'TO 15°' : 'LDG 30°';
    const gearEl = document.getElementById('sys-gear')!;
    gearEl.textContent = phys.gearDown ? 'DOWN' : 'UP';
    gearEl.className = `sys-pill ${phys.gearDown ? 'green' : ''}`;
    const brkEl = document.getElementById('sys-brake')!;
    brkEl.textContent = brakes ? 'BRK' : 'OFF';
    brkEl.className = `sys-pill ${brakes ? 'red' : ''}`;
    document.getElementById('sys-gload')!.textContent = `${phys.gLoad.toFixed(1)}G`;
    document.getElementById('sys-aoa')!.textContent = `${phys.aoaDeg.toFixed(1)}°`;

    // Master warnings
    const warn = document.getElementById('warning-banner')!;
    if (phys.stalling) {
      warn.textContent = '⚠ STALL — NOSE DOWN & ADD THROTTLE';
      warn.className = 'warn-red';
    } else if (phys.overspeed) {
      warn.textContent = '⚠ OVERSPEED — REDUCE THROTTLE';
      warn.className = 'warn-amber';
    } else if (!phys.onGround && phys.altitudeFt < 180 && phys.vsiFpm < -800) {
      warn.textContent = '⚠ TERRAIN · PULL UP!';
      warn.className = 'warn-red';
    } else {
      warn.className = 'hidden';
    }

    // Touchdown rating toast
    const td = document.getElementById('touchdown-toast')!;
    if (phys.lastTouchdownMsg) {
      td.textContent = phys.lastTouchdownMsg.text;
      td.style.borderColor = phys.lastTouchdownMsg.color;
      td.style.color = phys.lastTouchdownMsg.color;
      td.classList.remove('hidden');
    } else {
      td.classList.add('hidden');
    }

    this.drawCompass(phys.headingDeg);
    this.drawG1000(phys);
    this.drawMFD(phys);
    this.drawCenterReticle(phys, showCenterHud);
  }

  private drawCompass(hdg: number) {
    const ctx = this.compassCtx;
    const W = 380;
    const H = 44;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(10, 15, 24, 0.85)';
    ctx.fillRect(0, 0, W, H);

    const pxPerDeg = 3.2;
    const startDeg = Math.floor(hdg - W / 2 / pxPerDeg);
    const endDeg = Math.ceil(hdg + W / 2 / pxPerDeg);

    ctx.strokeStyle = '#64748b';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 10px JetBrains Mono, monospace';
    ctx.textAlign = 'center';

    for (let d = startDeg; d <= endDeg; d++) {
      if (d % 5 !== 0) continue;
      const x = W / 2 + (d - hdg) * pxPerDeg;
      const norm = ((d % 360) + 360) % 360;
      const major = norm % 10 === 0;
      ctx.beginPath();
      ctx.moveTo(x, H);
      ctx.lineTo(x, H - (major ? 12 : 6));
      ctx.stroke();

      if (norm % 30 === 0) {
        const lbl = norm === 0 ? 'N' : norm === 90 ? 'E' : norm === 180 ? 'S' : norm === 270 ? 'W' : String(norm / 10).padStart(2, '0');
        ctx.fillStyle = norm % 90 === 0 ? '#38bdf8' : '#e2e8f0';
        ctx.fillText(lbl, x, 16);
      }
    }

    // Center heading readout box
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.fillRect(W / 2 - 24, 2, 48, 19);
    ctx.strokeRect(W / 2 - 24, 2, 48, 19);
    ctx.fillStyle = '#4ade80';
    ctx.font = '700 12px JetBrains Mono, monospace';
    ctx.fillText(`${String(Math.round(hdg) % 360).padStart(3, '0')}°`, W / 2, 16);
  }

  private drawG1000(phys: FlightPhysics) {
    const ctx = this.g1000Ctx;
    const W = 300;
    const H = 210;
    ctx.clearRect(0, 0, W, H);

    // 1. Artificial Horizon (Sky / Ground Attitude Indicator)
    ctx.save();
    ctx.beginPath();
    ctx.rect(58, 12, W - 116, H - 24);
    ctx.clip();

    const cx = W / 2;
    const cy = H / 2;
    ctx.translate(cx, cy);
    ctx.rotate((-phys.rollDeg * Math.PI) / 180);
    const pitchPx = phys.pitchDeg * 3.1;

    ctx.fillStyle = '#1d6fa5'; // Sky blue
    ctx.fillRect(-200, -240 + pitchPx, 400, 240);
    ctx.fillStyle = '#7c5329'; // Desert ground brown
    ctx.fillRect(-200, pitchPx, 400, 240);

    // Horizon line
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-180, pitchPx);
    ctx.lineTo(180, pitchPx);
    ctx.stroke();

    // Pitch ladder ticks
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 9px JetBrains Mono, monospace';
    ctx.lineWidth = 1.2;
    for (let deg = -30; deg <= 30; deg += 10) {
      if (deg === 0) continue;
      const y = pitchPx - deg * 3.1;
      ctx.beginPath();
      ctx.moveTo(-26, y);
      ctx.lineTo(26, y);
      ctx.stroke();
      ctx.fillText(String(Math.abs(deg)), 32, y + 3);
    }
    ctx.restore();

    // Fixed yellow aircraft bore symbol
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 26, H / 2);
    ctx.lineTo(W / 2 - 8, H / 2);
    ctx.lineTo(W / 2 - 8, H / 2 + 6);
    ctx.moveTo(W / 2 + 26, H / 2);
    ctx.lineTo(W / 2 + 8, H / 2);
    ctx.lineTo(W / 2 + 8, H / 2 + 6);
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(W / 2 - 2, H / 2 - 2, 4, 4);

    // 2. Left Airspeed Tape (KIAS)
    ctx.fillStyle = 'rgba(8, 12, 20, 0.92)';
    ctx.fillRect(0, 0, 58, H);
    ctx.strokeStyle = '#334155';
    ctx.strokeRect(0, 0, 58, H);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 9px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('IAS KT', 29, 14);

    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = phys.stalling ? '#ef4444' : '#38bdf8';
    ctx.fillRect(4, H / 2 - 14, 50, 28);
    ctx.strokeRect(4, H / 2 - 14, 50, 28);
    ctx.fillStyle = phys.stalling ? '#f87171' : '#ffffff';
    ctx.font = '700 15px JetBrains Mono, monospace';
    ctx.fillText(String(Math.round(phys.airspeedKt)), 29, H / 2 + 5);

    ctx.fillStyle = '#38bdf8';
    ctx.font = '600 10px JetBrains Mono, monospace';
    ctx.fillText(`M ${phys.mach.toFixed(2)}`, 29, H - 10);

    // 3. Right Altitude Tape (FT MSL) + VSI
    ctx.fillStyle = 'rgba(8, 12, 20, 0.92)';
    ctx.fillRect(W - 58, 0, 58, H);
    ctx.strokeStyle = '#334155';
    ctx.strokeRect(W - 58, 0, 58, H);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 9px Inter, sans-serif';
    ctx.fillText('ALT FT', W - 29, 14);

    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#4ade80';
    ctx.fillRect(W - 54, H / 2 - 14, 50, 28);
    ctx.strokeRect(W - 54, H / 2 - 14, 50, 28);
    ctx.fillStyle = '#4ade80';
    ctx.font = '700 13px JetBrains Mono, monospace';
    ctx.fillText(String(Math.round(phys.altitudeFt)), W - 29, H / 2 + 5);

    const vsiSign = phys.vsiFpm >= 0 ? '+' : '';
    ctx.fillStyle = Math.abs(phys.vsiFpm) > 1500 ? '#facc15' : '#cbd5e1';
    ctx.font = '600 9.5px JetBrains Mono, monospace';
    ctx.fillText(`${vsiSign}${Math.round(phys.vsiFpm / 10) * 10}`, W - 29, H - 10);
  }

  private drawMFD(phys: FlightPhysics) {
    const ctx = this.mfdCtx;
    const W = 230;
    const H = 210;
    const cx = W / 2;
    const cy = H / 2 + 12;

    ctx.fillStyle = '#070c14';
    ctx.fillRect(0, 0, W, H);

    // Radar range rings (5 km, 10 km, 20 km)
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.2)';
    ctx.lineWidth = 1;
    for (const r of [28, 56, 84]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Track-up Dubai Landmark Radar
    const rangeM = 20000;
    const scale = 84 / rangeM;
    const hdgRad = (phys.headingDeg * Math.PI) / 180;

    ctx.font = '700 9px JetBrains Mono, monospace';
    for (const wp of DUBAI_WAYPOINTS) {
      const p = latLonToWorld(wp.lat, wp.lon);
      const dx = p.x - phys.position.x;
      const dz = p.z - phys.position.z;
      // Rotate into track-up screen coordinates
      const rx = dx * Math.cos(hdgRad) + dz * Math.sin(hdgRad);
      const ry = -dx * Math.sin(hdgRad) + dz * Math.cos(hdgRad);
      const sx = cx + rx * scale;
      const sy = cy + ry * scale;
      if (sx < 8 || sx > W - 8 || sy < 22 || sy > H - 8) continue;

      ctx.fillStyle = wp.id === 'dxb' ? '#4ade80' : '#f59e0b';
      ctx.beginPath();
      ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      ctx.textAlign = 'left';
      ctx.fillText(wp.shortName, sx + 5, sy + 3);
    }

    // Center player aircraft chevron
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 8);
    ctx.lineTo(cx + 6, cy + 6);
    ctx.lineTo(cx, cy + 3);
    ctx.lineTo(cx - 6, cy + 6);
    ctx.closePath();
    ctx.fill();

    // Header
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 10px JetBrains Mono, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('DUBAI NAV RADAR · 20KM', 8, 14);
  }

  private drawCenterReticle(phys: FlightPhysics, show: boolean) {
    const ctx = this.hudCtx;
    const W = 420;
    const H = 300;
    ctx.clearRect(0, 0, W, H);
    if (!show) return;

    // Subtle green fighter/airliner HUD pitch ladder in Cockpit View
    ctx.save();
    ctx.strokeStyle = 'rgba(74, 222, 128, 0.72)';
    ctx.fillStyle = 'rgba(74, 222, 128, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.translate(W / 2, H / 2);
    ctx.rotate((-phys.rollDeg * Math.PI) / 180);
    const pitchPx = phys.pitchDeg * 4.5;

    ctx.beginPath();
    ctx.moveTo(-75, pitchPx);
    ctx.lineTo(-22, pitchPx);
    ctx.moveTo(22, pitchPx);
    ctx.lineTo(75, pitchPx);
    ctx.stroke();

    for (const deg of [-20, -10, 10, 20]) {
      const y = pitchPx - deg * 4.5;
      ctx.beginPath();
      ctx.moveTo(-42, y);
      ctx.lineTo(-18, y);
      ctx.moveTo(18, y);
      ctx.lineTo(42, y);
      ctx.stroke();
    }
    ctx.restore();

    // Flight Path Vector circle
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, 7, 0, Math.PI * 2);
    ctx.moveTo(W / 2 - 16, H / 2);
    ctx.lineTo(W / 2 - 7, H / 2);
    ctx.moveTo(W / 2 + 7, H / 2);
    ctx.lineTo(W / 2 + 16, H / 2);
    ctx.moveTo(W / 2, H / 2 - 7);
    ctx.lineTo(W / 2, H / 2 - 14);
    ctx.stroke();
  }
}
