// =========================================================================
// V10 Interactive Dual-Store Architectural Minimap Radar (Click-to-Teleport)
// =========================================================================
const STORE_BOUNDS = {
  wutaishan: { minX: -10.5, maxX: 10.5, minZ: -36.5, maxZ: 18.5, title: '五台山总店 · 平面导览' },
  xuanwu:    { minX: -12.5, maxX: 46.5, minZ: -25.5, maxZ: 18.5, title: '玄武湖分店 · 平面导览' },
};

export function createMinimap({ onTeleport, onSelectWaypoint }) {
  const dock = document.getElementById('minimap-dock');
  const titleEl = document.getElementById('minimap-title');
  const toggleBtn = document.getElementById('minimap-toggle');
  const canvas = document.getElementById('minimap-canvas');
  if (!dock || !canvas) return { update: () => {}, toggle: () => {} };

  const ctx = canvas.getContext('2d');
  let curStore = 'wutaishan';
  let curWaypoints = [];
  let collapsed = false;

  function toPx(wx, wz, b) {
    const pad = 12;
    const uw = canvas.width - pad * 2;
    const uh = canvas.height - pad * 2;
    const nx = (wx - b.minX) / (b.maxX - b.minX);
    const nz = (wz - b.minZ) / (b.maxZ - b.minZ);
    return [pad + nx * uw, pad + nz * uh];
  }

  function fromPx(px, py, b) {
    const pad = 12;
    const uw = canvas.width - pad * 2;
    const uh = canvas.height - pad * 2;
    const wx = b.minX + ((px - pad) / uw) * (b.maxX - b.minX);
    const wz = b.minZ + ((py - pad) / uh) * (b.maxZ - b.minZ);
    return { x: wx, z: wz };
  }

  function drawRectWorld(b, x0, z0, x1, z1, fill, stroke) {
    const [px0, py0] = toPx(x0, z0, b);
    const [px1, py1] = toPx(x1, z1, b);
    const rx = Math.min(px0, px1), ry = Math.min(py0, py1);
    const rw = Math.abs(px1 - px0), rh = Math.abs(py1 - py0);
    if (fill) { ctx.fillStyle = fill; ctx.fillRect(rx, ry, rw, rh); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.2; ctx.strokeRect(rx, ry, rw, rh); }
  }

  function drawFloorplan(storeId, b) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'rgba(18, 17, 15, 0.92)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (storeId === 'wutaishan') {
      // Guangzhou Rd sunken ramp (Z: 0..17, X: -4.5..4.5)
      drawRectWorld(b, -4.5, 0, 4.5, 17.5, 'rgba(130, 145, 128, 0.20)', 'rgba(217, 164, 82, 0.35)');
      // Double-yellow ramp tunnel (Z: -18..0, X: -4.5..4.5)
      drawRectWorld(b, -4.5, -18, 4.5, 0, 'rgba(243, 236, 224, 0.12)', 'rgba(243, 236, 224, 0.35)');
      // Center yellow lines
      const [lx, ly0] = toPx(0, -17.5, b);
      const [, ly1] = toPx(0, 0, b);
      ctx.strokeStyle = 'rgba(232, 176, 48, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(lx, ly0); ctx.lineTo(lx, ly1); ctx.stroke();
      // Main underground book hall (Z: -35.6..-18, X: -9.6..9.6)
      drawRectWorld(b, -9.6, -35.6, 9.6, -18, 'rgba(243, 236, 224, 0.15)', 'rgba(243, 236, 224, 0.42)');
      // 14m longitudinal postcard wall line (X: -3.65, Z: -33.2..-19.2)
      const [px, pz0] = toPx(-3.65, -33.2, b);
      const [, pz1] = toPx(-3.65, -19.2, b);
      ctx.strokeStyle = '#d4544c';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(px, pz0); ctx.lineTo(px, pz1); ctx.stroke();
      // West wing cafe bar & reading table
      drawRectWorld(b, -8.6, -31.8, -5.8, -23.6, 'rgba(217, 164, 82, 0.24)', 'rgba(217, 164, 82, 0.55)');
      // Labels
      ctx.fillStyle = 'rgba(243, 236, 224, 0.62)';
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('广州路入口', ...toPx(0, 14.5, b));
      ctx.fillText('明信片墙', ...toPx(-3.8, -26.5, b));
      ctx.fillText('咖啡角', ...toPx(-7.2, -29.5, b));
      ctx.fillText('诗之国度', ...toPx(7.2, -26.0, b));
      ctx.fillText('文创盖章', ...toPx(3.0, -32.2, b));
    } else {
      // Xuanwu Lake vast water (east & north!)
      drawRectWorld(b, -12.5, -25.5, 46.5, 18.5, 'rgba(34, 108, 128, 0.44)', null);
      // Park plaza & trimmed emerald lawn (strictly X <= 8.4, Z >= -22.8)
      drawRectWorld(b, -12.5, -22.8, 8.4, 18.5, 'rgba(66, 118, 54, 0.34)', 'rgba(186, 182, 172, 0.55)');
      // East Lake Islet (翠洲亭)
      drawRectWorld(b, 27.0, -25.0, 45.8, -8.0, 'rgba(72, 128, 58, 0.36)', 'rgba(186, 182, 172, 0.55)');
      // Expanded 3-zone pavilion (West Checkout Wing + Main East Hall)
      drawRectWorld(b, -10.8, -5.4, 4.6, 2.2, 'rgba(243, 236, 224, 0.24)', 'rgba(243, 236, 224, 0.65)');
      // Green window highlight
      const [wx0, wy0] = toPx(-1.4, -5.4, b);
      const [wx1] = toPx(1.4, -5.4, b);
      ctx.strokeStyle = '#6ad478';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(wx0, wy0); ctx.lineTo(wx1, wy0); ctx.stroke();
      // Cantilevered cedar timber viewing deck
      drawRectWorld(b, 7.4, 2.8, 11.8, 10.8, 'rgba(186, 128, 72, 0.48)', 'rgba(217, 164, 82, 0.72)');
      // Classical Stone Arch Bridge connecting shore (8.6) -> East Islet (27.4)!
      drawRectWorld(b, 8.6, -18.2, 27.4, -14.8, 'rgba(216, 210, 196, 0.62)', 'rgba(243, 236, 224, 0.85)');
      // Labels
      ctx.fillStyle = 'rgba(243, 236, 224, 0.78)';
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('绿植书屋', ...toPx(-2.5, -1.2, b));
      ctx.fillText('亲水栈道', ...toPx(9.6, 7.4, b));
      ctx.fillText('玄武湖', ...toPx(20.5, 2.5, b));
      ctx.fillText('石拱桥', ...toPx(18.0, -16.0, b));
      ctx.fillText('翠洲亭', ...toPx(36.8, -16.2, b));
    }
  }

  function update(storeId, pos, yaw, waypoints, activeIdx) {
    curStore = storeId;
    curWaypoints = waypoints || [];
    const b = STORE_BOUNDS[storeId] || STORE_BOUNDS.wutaishan;
    if (titleEl) titleEl.textContent = b.title;
    if (collapsed) return;

    drawFloorplan(storeId, b);

    // Draw numbered waypoint dots
    curWaypoints.forEach((wp, i) => {
      const [wx, wy] = toPx(wp.pos.x, wp.pos.z, b);
      ctx.beginPath();
      ctx.arc(wx, wy, i === activeIdx ? 5.5 : 3.6, 0, Math.PI * 2);
      ctx.fillStyle = i === activeIdx ? '#e6b566' : 'rgba(243, 236, 224, 0.48)';
      ctx.fill();
    });

    // Draw live visitor position & view-direction cone
    const [vx, vy] = toPx(pos.x, pos.z, b);
    // Forward in Three.js is (-sin(yaw), -cos(yaw)) -> in canvas X right, Y down (Z increases down):
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const angle = Math.atan2(fz, fx);

    ctx.save();
    ctx.translate(vx, vy);
    ctx.rotate(angle);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 24);
    g.addColorStop(0, 'rgba(240, 194, 102, 0.65)');
    g.addColorStop(1, 'rgba(240, 194, 102, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 24, -0.52, 0.52);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fff5dc';
    ctx.strokeStyle = '#b53a36';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function toggle() {
    collapsed = !collapsed;
    dock.classList.toggle('collapsed', collapsed);
    if (toggleBtn) toggleBtn.textContent = collapsed ? '展开' : '收起';
  }

  toggleBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    toggle();
  });

  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const py = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const b = STORE_BOUNDS[curStore] || STORE_BOUNDS.wutaishan;

    // First check if user clicked near a numbered waypoint dot!
    for (let i = 0; i < curWaypoints.length; i++) {
      const [wx, wy] = toPx(curWaypoints[i].pos.x, curWaypoints[i].pos.z, b);
      if (Math.hypot(px - wx, py - wy) < 11) {
        onSelectWaypoint?.(i);
        return;
      }
    }
    const world = fromPx(px, py, b);
    onTeleport?.(world.x, world.z);
  });

  return { update, toggle };
}
