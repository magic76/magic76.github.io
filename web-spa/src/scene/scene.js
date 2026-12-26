import { town, room } from "./locations.js";

// Project DOM controls without triggering a React render during a drag.
function layout(entries, camera, width, height, face, THREE) {
  const placed = [];
  const point = new THREE.Vector3();
  if (face) {
    point.copy(face).project(camera);
    if (Math.abs(point.z) <= 1)
      placed.push({ x: ((1 + point.x) * width) / 2, y: ((1 - point.y) * height) / 2, w: height * 0.13, h: height * 0.16 });
  }
  for (const entry of entries) {
    const [, x, y, z] = entry,
      button = entry.button,
      w = entry.width;
    // Keep reading surfaces clear without moving the camera target.
    const offset = entry[0] === "黑板" || entry[0] === "照片牆" ? 1.15 : 0;
    point.set(x, y + offset, z).project(camera);
    button.hidden = Math.abs(point.z) > 1 || Math.abs(point.x) > 1.05 || Math.abs(point.y) > 1;
    if (button.hidden) continue;
    const left = Math.max(w / 2 + 12, Math.min(width - w / 2 - 12, ((point.x + 1) * width) / 2));
    const top = Math.min(height - 38, Math.max(142, ((1 - point.y) * height) / 2));
    button.hidden = true;
    for (let j = 0; j < height / 25; j++) {
      const y = top + Math.ceil(j / 2) * 52 * (j % 2 ? 1 : -1);
      if (
        y < 136 ||
        y > height - 32 ||
        placed.some((p) => Math.abs(left - p.x) < (w + p.w) / 2 + 6 && Math.abs(y - p.y) < (44 + p.h) / 2 + 6)
      )
        continue;
      placed.push({ x: left, y, w, h: 44 });
      button.hidden = false;
      button.style.transform = "translate(" + Math.round(left - w / 2) + "px," + Math.round(y - 22) + "px)";
      break;
    }
  }
}

export function mountScene(host, place, select, status, onPick) {
  let view,
    closed = false,
    pendingFraming = false;
  const canvas = document.createElement("canvas");
  async function load() {
    const context = canvas.getContext("webgl2", { antialias: true });
    if (!context) throw Error("WebGL2 unavailable");
    const url = "/tide/three.js";
    await import(/* @vite-ignore */ url);
    if (!closed) { view = createView(host, place, select, status, canvas, context, window.THREE, onPick); if (pendingFraming) view.setCallFraming(true); }
  }
  load().catch(() => {
    if (!closed) status("failed");
  });
  return {
    dispose() {
      closed = true;
      view?.dispose();
    },
    reset() {
      view?.reset();
    },
    setMarks(checked, glow) {
      view?.setMarks(checked, glow);
    },
    setCallFraming(on) {
      pendingFraming = on;
      view?.setCallFraming(on);
    },
  };
}

function createView(host, place, select, status, canvas, context, THREE, onPick) {
  const scene = new THREE.Scene(),
    controller = new AbortController(),
    { signal } = controller;

  const resources = [];
  const camera = place ? new THREE.PerspectiveCamera(62, 1, 0.05, 50) : new THREE.OrthographicCamera(-8, 8, 8, -8, 0.1, 100);
  const face =
    place?.id === "cafe"
      ? new THREE.Vector3(-0.24, 1.84, -0.41)
      : place?.id === "classroom"
        ? new THREE.Vector3(1.19, 1.72, -1.72)
        : place?.id === "home"
          ? new THREE.Vector3(1.05, 1.62, -2.45)
          : null;
  let renderer,
    entries,
    clearPhotos,
    observer,
    frame = 0,
    drag,
    move,
    ready = false;
  let callFraming = false;
  let yaw = place ? 0 : 0.55,
    pitch = 0,
    zoom = 1,
    width,
    height;
  function dispose() {
    if (signal.aborted) return;
    controller.abort();
    observer?.disconnect();
    cancelAnimationFrame(frame);
    clearPhotos?.();
    scene.traverse((o) => {
      if (o.isMesh) resources.push(o.geometry, o.material, o.material.map);
      o.shadow?.dispose();
    });
    for (const r of new Set(resources)) r?.dispose();
    renderer?.dispose();
    renderer?.forceContextLoss();
    host.replaceChildren();
  }
  function fail() {
    if (!signal.aborted) {
      dispose();
      status("failed");
    }
  }
  function invalidateShadows() {
    if (signal.aborted) return;
    renderer.shadowMap.needsUpdate = true;
    schedule();
  }
  function schedule() {
    if (entries && !signal.aborted && !frame && !document.hidden) frame = requestAnimationFrame(draw);
  }
  function draw(now) {
    frame = 0;
    if (document.hidden || signal.aborted) return;
    try {
      if (!place) {
        const aspect = width / height,
          half = Math.max(6.8, 6.8 / aspect) / zoom;
        Object.assign(camera, { left: -half * aspect, right: half * aspect, top: half, bottom: -half });
        camera.position.set(Math.sin(yaw) * 15, 15, Math.cos(yaw) * 15);
        camera.lookAt(0, 0, 0);
        camera.updateProjectionMatrix();
      } else {
        if (move) {
          const t = matchMedia("(prefers-reduced-motion: reduce)").matches
              ? 1
              : THREE.MathUtils.clamp((now - move.start) / 650, 0, 1),
            u = t * t * (3 - 2 * t);
          camera.position.lerpVectors(move.from, move.to, u);
          yaw = move.sy + (move.ey - move.sy) * u;
          pitch = move.sp + (move.ep - move.sp) * u;
          if (t === 1) move = null;
          else schedule();
        }
        camera.rotation.set(pitch, yaw, 0, "YXZ");
      }
      renderer.render(scene, camera);
      layout(entries, camera, width, height, face, THREE);
      if (!ready) {
        ready = true;
        status("ready");
      }
    } catch {
      fail();
    }
  }
  function reset() {
    move = null;
    camera.position.set(0, 1.65, 3.6);
    yaw = pitch = 0;
    select(null);
    schedule();
  }
  function applyFraming() {
    if (!place || !width) return;
    // Mobile call overlay covers the lower half; shift the scene up so the
    // host's face stays clear of the topic card. Labels project through the
    // same camera, so they move with the scene.
    if (callFraming && width < 1024)
      camera.setViewOffset(width, height, 0, Math.round(height * 0.14), width, height);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    schedule();
  }
  function resize() {
    width = host.clientWidth;
    height = host.clientHeight;
    renderer.setSize(width, height);
    if (place) {
      camera.aspect = width / height;
      applyFraming();
    }
    for (const e of entries) e.width = e.button.offsetWidth || e.width;
    schedule();
  }
  async function start() {
    renderer = new THREE.WebGLRenderer({ canvas, context });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.shadowMap.enabled = true;
    // Camera motion alone cannot change the directional light's shadow map.
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.append(canvas);
    canvas.addEventListener("webglcontextlost", fail, { signal });
    scene.background = new THREE.Color(place ? 0xf4e6d0 : 0xfff6e9);
    scene.add(new THREE.HemisphereLight(0xfff5eb, 0xb5a2af, 2));
    const sun = new THREE.DirectionalLight(0xffe4bd, place ? 2 : 2.4),
      r = place ? 5 : 9;
    sun.position.set(...(place ? [-3, 4, 3] : [-7, 12, 8]));
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r });
    sun.shadow.normalBias = place ? 0.025 : 0.03;
    scene.add(sun);
    if (place) camera.position.set(0, 1.65, 3.6);
    const data = place
      ? await room({ scene, signal, schedule: invalidateShadows, resources, THREE }, place)
      : { entries: town(scene, THREE) };
    if (signal.aborted) return;
    entries = data.entries;
    for (const e of entries) {
      const [name, x, y, z, destination, description, href, action] = e;
      const button = document.createElement("button");
      button.textContent = name;
      button.dataset.entry = name;
      host.append(button);
      e.button = button;
      button.addEventListener(
        "click",
        () => {
          if (typeof action === "function") {
            action();
            invalidateShadows();
          } else if (action) data.lamp.intensity = data.lamp.intensity ? 0 : 8;
          if (destination) {
            const to = new THREE.Vector3(...destination),
              d = new THREE.Vector3(x, y, z).sub(to);
            const delta = Math.atan2(-d.x, -d.z) - yaw;
            move = {
              from: camera.position.clone(),
              to,
              sy: yaw,
              sp: pitch,
              ey: yaw + Math.atan2(Math.sin(delta), Math.cos(delta)),
              ep: Math.atan2(d.y, Math.hypot(d.x, d.z)),
              start: performance.now(),
            };
            schedule();
          }
          select({ name, description, href });
          onPick?.(name);
        },
        { signal },
      );
    }
    canvas.addEventListener(
      "pointerdown",
      (e) => {
        move = null;
        drag = [e.pointerId, e.clientX, e.clientY, yaw, pitch];
        canvas.setPointerCapture(e.pointerId);
      },
      { signal },
    );
    canvas.addEventListener(
      "pointermove",
      (e) => {
        if (drag?.[0] !== e.pointerId) return;
        yaw = drag[3] + (e.clientX - drag[1]) * (place ? 0.005 : -0.006);
        pitch = THREE.MathUtils.clamp(drag[4] + (e.clientY - drag[2]) * 0.004, -0.65, 0.65);
        schedule();
      },
      { signal },
    );
    canvas.addEventListener(
      "lostpointercapture",
      () => {
        drag = null;
      },
      { signal },
    );
    if (!place)
      canvas.addEventListener(
        "wheel",
        (e) => {
          e.preventDefault();
          zoom = THREE.MathUtils.clamp(zoom - e.deltaY * 0.001, 0.8, 1.6);
          schedule();
        },
        { signal, passive: false },
      );
    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.hidden) {
          cancelAnimationFrame(frame);
          frame = 0;
        } else schedule();
      },
      { signal },
    );
    observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();
    if (place?.id === "home") {
      const { attachPhotoWall } = await import("./photo-wall.js");
      if (!signal.aborted) clearPhotos = attachPhotoWall(data.photoFrames, schedule, THREE);
    }
  }
  start().catch(fail);
  function setMarks(checked, glow) {
    if (!entries) return;
    for (const e of entries) {
      const done = checked.includes(e[0]);
      e.button.textContent = done ? e[0] + " ✓" : e[0];
      e.button.classList.toggle("tide-glow", glow === e[0]);
      e.button.classList.toggle("tide-done", done);
      e.width = e.button.offsetWidth || e.width;
    }
    schedule();
  }
  return {
    dispose,
    reset,
    setMarks,
    setCallFraming(on) {
      callFraming = on;
      applyFraming();
    },
  };
}
