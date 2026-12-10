import * as THREE from 'three';

export function createStageCalibrationTexture(isDark: boolean, maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;

  // Base radial studio floor gradient
  const grad = ctx.createRadialGradient(cx, cy, 30, cx, cy, size * 0.5);
  if (isDark) {
    grad.addColorStop(0, '#162032');
    grad.addColorStop(0.45, '#101725');
    grad.addColorStop(1, '#0B0F17');
  } else {
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.45, '#EEF1F5');
    grad.addColorStop(1, '#E2E6EC');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const ringMajor = isDark ? 'rgba(148, 163, 184, 0.22)' : 'rgba(51, 65, 85, 0.20)';
  const ringMinor = isDark ? 'rgba(148, 163, 184, 0.10)' : 'rgba(51, 65, 85, 0.10)';
  const cobaltAccent = isDark ? 'rgba(59, 130, 246, 0.42)' : 'rgba(30, 64, 175, 0.34)';
  const amberAccent = isDark ? 'rgba(251, 191, 36, 0.40)' : 'rgba(180, 83, 9, 0.30)';
  const emeraldAccent = isDark ? 'rgba(16, 185, 129, 0.36)' : 'rgba(4, 120, 87, 0.28)';

  // Concentric calibration rings
  const radii = [90, 170, 260, 345, 430, 485];
  radii.forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = idx % 2 === 0 ? ringMajor : ringMinor;
    ctx.lineWidth = idx === 2 || idx === 4 ? 2 : 1.25;
    if (idx === 3) {
      ctx.setLineDash([6, 8]);
    } else {
      ctx.setLineDash([]);
    }
    ctx.stroke();
  });
  ctx.setLineDash([]);

  // Sector accent arcs matching the 3 pillars (120-degree spacing)
  const drawArc = (startDeg: number, endDeg: number, radius: number, color: string, width: number) => {
    ctx.beginPath();
    ctx.arc(cx, cy, radius, (startDeg * Math.PI) / 180, (endDeg * Math.PI) / 180);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  };

  drawArc(-150, -30, 352, cobaltAccent, 4);
  drawArc(10, 110, 352, amberAccent, 4);
  drawArc(130, 200, 352, emeraldAccent, 4);

  // Degree tick marks around outer calibration track
  for (let deg = 0; deg < 360; deg += 5) {
    const rad = (deg * Math.PI) / 180;
    const isMajor = deg % 30 === 0;
    const isMid = deg % 15 === 0;
    const inner = isMajor ? 412 : isMid ? 420 : 424;
    const outer = 430;

    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * inner, cy + Math.sin(rad) * inner);
    ctx.lineTo(cx + Math.cos(rad) * outer, cy + Math.sin(rad) * outer);
    ctx.strokeStyle = isMajor ? ringMajor : ringMinor;
    ctx.lineWidth = isMajor ? 2 : 1;
    ctx.stroke();
  }

  // Orthogonal stage crosshairs (faint inner calibration lines)
  for (let i = 0; i < 6; i++) {
    const rad = (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * 95, cy + Math.sin(rad) * 95);
    ctx.lineTo(cx + Math.cos(rad) * 410, cy + Math.sin(rad) * 410);
    ctx.strokeStyle = ringMinor;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.max(1, maxAnisotropy);
  texture.needsUpdate = true;
  return texture;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size / 2;
  const grad = ctx.createRadialGradient(cx, cx, 8, cx, cx, cx);
  grad.addColorStop(0, 'rgba(3, 6, 12, 0.72)');
  grad.addColorStop(0.45, 'rgba(3, 6, 12, 0.34)');
  grad.addColorStop(1, 'rgba(3, 6, 12, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

export function createBrushedMetalRoughnessMap(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#555555';
  ctx.fillRect(0, 0, size, size);

  // Subtle horizontal brushed streaks in linear space
  for (let y = 0; y < size; y++) {
    const v = 64 + Math.floor((Math.sin(y * 0.73) * 0.5 + 0.5) * 70 + (Math.cos(y * 2.1) * 0.5 + 0.5) * 35);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, size, 1);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 1);
  texture.needsUpdate = true;
  return texture;
}
