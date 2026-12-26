import { decorateRoom } from "./room-details.js";
export const places = [
  {
    name: "咖啡館",
    description: "用英文點餐、選擇飲料與客製化需求。",
    href: "/tide/interior?room=cafe",
    id: "cafe",
    direct: "/teacher/live?mode=course&lesson=travel_u1_l1",
    file: "Cafe.json",
    x: -3,
    z: -1.6,
    wall: 0xf4d5ad,
    roof: 0xb86e55,
  },
  {
    name: "語言教室",
    description: "找 AI 老師練習口說，沿用你的學習設定。",
    href: "/tide/interior?room=classroom",
    id: "classroom",
    direct: "/teacher/live",
    file: "Classroom.json",
    x: 3,
    z: -1.6,
    wall: 0xf8e7bd,
    roof: 0x9672a4,
  },
  {
    name: "我的家",
    description: "查看生活便利貼與拍立得收藏。",
    href: "/tide/interior?room=home",
    id: "home",
    direct: "/notes",
    file: "",
    x: 0,
    z: 2.7,
    wall: 0xf4e1cc,
    roof: 0xc47d8a,
  },
];

export function town(scene, THREE) {
  const geometry = new THREE.BoxGeometry(),
    materials = new Map();
  function material(color) {
    if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.85 }));
    return materials.get(color);
  }
  function mesh(g, c, x, y, z, w, h, d, parent = scene) {
    const m = new THREE.Mesh(g, material(c));
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  const box = (c, x, y, z, w, h, d, parent) => mesh(geometry, c, x, y, z, w, h, d, parent);
  box(0xc2d6a5, 0, -0.35, 0, 12, 0.7, 11);
  box(0xe5d6b7, 0, 0.025, 0, 9, 0.05, 1.2);
  box(0xe5d6b7, 0, 0.026, 1.6, 1.3, 0.05, 4.3);
  const roof = new THREE.CylinderGeometry(0, 1, 1, 4);
  const sphere = new THREE.SphereGeometry(1, 12, 8);
  for (const p of places) {
    const g = new THREE.Group();
    g.position.set(p.x, 0, p.z);
    scene.add(g);
    box(0xc9b395, 0, 0.1, 0, 2.7, 0.2, 2.4, g);
    box(p.wall, 0, 1.03, 0, 2.35, 1.8, 2.05, g);
    const top = mesh(roof, p.roof, 0, 2.28, 0, 1.9, 0.85, 1.7, g);
    top.rotation.y = Math.PI / 4;
    // Tiled eaves, chimneys and striped shop awnings.
    box(p.roof, 0, 1.91, 0, 2.65, 0.09, 2.39, g);
    box(0xc89784, 0.72, 2.5, -0.35, 0.29, 0.75, 0.3, g);
    box(0xffefd4, 0.72, 2.9, -0.35, 0.37, 0.09, 0.38, g);
    for (let j = -4; j <= 4; j++)
      box(j % 2 ? p.roof : 0xfff5de, j * 0.25, 1.69, 1.22, 0.25, 0.18, 0.46, g).rotation.x = 0.24;
    box(0x80644e, 0, 0.65, 1.04, 0.53, 1.1, 0.08, g);
    for (const x of [-0.73, 0.73]) {
      box(0xf9edce, x, 1.25, 1.04, 0.58, 0.65, 0.09, g);
      box(0x8eb4ba, x, 1.25, 1.1, 0.45, 0.51, 0.04, g);
      box(0xf9edce, x, 1.25, 1.13, 0.045, 0.51, 0.04, g);
    }
    box(0xe9d6a9, 0, 0.09, 1.5, 1.05, 0.18, 0.55, g);
  }
  for (const [x, z] of [
    [-5, -3.7],
    [5, -3.6],
    [-5, 3.5],
    [5, 3.5],
    [-2.5, 4.5],
    [2.5, 4.5],
    [0, -4.4],
  ]) {
    box(0x907253, x, 0.45, z, 0.22, 0.9, 0.22);
    mesh(sphere, x * z < 0 ? 0xd88e9f : 0x86a782, x, 1.2, z, 0.65, 0.85, 0.65);
    mesh(sphere, x * z < 0 ? 0xffbda9 : 0xadc687, x - 0.22, 1.55, z, 0.46, 0.48, 0.46);
  }

  for (const side of [-1, 1]) {
    box(0xffe6cc, side * 3.1, 0.31, 2.8, 2.28, 0.12, 0.1);
    for (let i = -3; i <= 3; i++) {
      const x = side * 3.1 + i * 0.35;
      box(0xffefda, x, 0.27, 2.8, 0.16, 0.54, 0.13);
      mesh(sphere, i % 2 ? 0xcc799b : 0xffdf91, x, 0.15, 3.08, 0.18, 0.19, 0.16);
    }
    for (let i = 0; i < 4; i++) mesh(sphere, 0x839d78, side * (1.8 + i * 0.69), 0.24, -3.32, 0.45, 0.37, 0.35);
  }
  return places.map((p) => [p.name, p.x, 3.5, p.z, null, p.description, p.href]);
}

export async function room({ scene, signal, schedule, resources, THREE }, { id, direct, file }) {
  const photoFrames = [];
  const geo = {
      box: new THREE.BoxGeometry(),
      tube: new THREE.CylinderGeometry(0.5, 0.5, 1, 24),
      ball: new THREE.SphereGeometry(0.5, 20, 12),
    },
    mats = new Map();
  resources.push(...Object.values(geo));
  function mesh(c, x, y, z, w, h, d, kind = "box", r = 0) {
    if (!mats.has(c)) {
      const mat = new THREE.MeshStandardMaterial({
        color: parseInt({ 166864: "815672", 945333: "985f52" }[c] || c, 16),
        roughness: 0.85,
      });
      mats.set(c, mat);
      resources.push(mat);
    }
    const m = new THREE.Mesh(geo[kind], mats.get(c));
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    m.rotation.z = (r * Math.PI) / 180;
    m.castShadow = w < 3 && h < 3;
    m.receiveShadow = true;
    scene.add(m);
    return m;
  }
  if (file) {
    const res = await fetch("/tide/" + file, { signal });
    if (!res.ok) throw Error("Room data unavailable");
    const data = await res.json();
    signal.throwIfAborted();
    for (const p of data.parts) {
      if (p.group !== "room" || !geo[p.kind]) continue;
      const m = mesh(p.c === "bay" ? "b3d7df" : p.c === "glow" ? "fff1ac" : p.c, p.x, p.y, -p.z, p.w, p.h, p.d, p.kind, p.r);
      if (p.c === "bay") {
        const t = new THREE.TextureLoader().load("/tide/Sea.webp", () => schedule());
        t.colorSpace = THREE.SRGBColorSpace;
        m.material = new THREE.MeshBasicMaterial({ map: t });
      }
    }
  } else {
    mesh("bc9470", 0, -0.05, 0, 7, 0.1, 10);
    mesh("f3e5ce", 0, 1.8, -3.5, 7, 3.6, 0.12);
    for (const x of [-3.45, 3.45]) mesh("e8d9c3", x, 1.8, 0, 0.12, 3.6, 10);
    mesh("f9efdf", 0, 3.6, 0, 7, 0.1, 10);
    mesh("b4c9b3", -1.9, 0.25, -1.2, 1.5, 0.5, 2.7);
    mesh("fff4df", -1.9, 0.55, -1.2, 1.45, 0.22, 2.6);
    mesh("d4a69b", -1.9, 0.69, -0.8, 1.43, 0.12, 1.7);
    mesh("fffaf0", -1.9, 0.75, -2.1, 1, 0.2, 0.55);
    mesh("a77c56", 1.8, 0.85, -2.2, 2, 0.12, 0.85);
    for (const x of [0.95, 2.65]) for (const z of [-2.5, -1.9]) mesh("89664d", x, 0.4, z, 0.1, 0.8, 0.1);
    mesh("b5d8e2", -1.8, 2.15, -3.42, 1.8, 1.25, 0.06);
    mesh("fff4db", -1.8, 2.15, -3.36, 0.08, 1.25, 0.08);
    mesh("fff4db", -1.8, 2.15, -3.36, 1.8, 0.08, 0.08);
    mesh("b88e65", 1.65, 2.05, -3.4, 2.3, 1.25, 0.1);
    for (let i = 0; i < 3; i++) {
      const card = mesh("fff7df", 0.95 + i * 0.7, 2.05, -3.32, 0.48, 0.58, 0.04, "box", i === 1 ? 5 : -5);
      const photo = mesh("d6c9b4", card.position.x, 2.1, -3.29, 0.39, 0.39, 0.01, "box", i === 1 ? 5 : -5);
      photo.material = new THREE.MeshBasicMaterial({ color: 0xd6c9b4 });
      photoFrames.push(photo);
    }
    mesh("d9b8a0", 0, 0.025, 0.7, 2.6, 0.05, 2.4);
  }
  const lamp = new THREE.PointLight(0xffc778, 0, 4);
  lamp.position.set(2.5, 1.5, -2.1);
  scene.add(lamp);
  if (!file) {
    mesh("84684d", 2.5, 1.08, -2.1, 0.35, 0.08, 0.35, "tube");
    mesh("84684d", 2.5, 1.28, -2.1, 0.06, 0.4, 0.06, "tube");
    mesh("f0cf89", 2.5, 1.52, -2.1, 0.48, 0.3, 0.48, "tube");
  }
  const entries =
    id === "cafe"
      ? [
          ["Mia", -0.24, 2.05, -0.41, [0, 1.65, 2.3], "和 Mia 聊聊，點一杯飲料。"],
          ["吧台", 0, 1.45, -0.2, [0, 1.65, 2.3], "用英文向店員點餐。", direct],
          ["帳單", 0.85, 1.3, 0.1, [0.6, 1.65, 2.3], "Could I get the bill? 練習結帳。"],
          ["菜單", -1.5, 1.5, -0.3, [-1.2, 1.65, 2.4], "Latte · Espresso · Tea\n試著用英文點一杯飲料。", direct],
          ["窗邊", 2.2, 1.4, -2, [1.8, 1.65, -0.9], "坐在窗邊欣賞海景。"],
        ]
      : id === "classroom"
        ? [
            ["老師", 1.19, 2.15, -1.72, [0.8, 1.65, 1.2], "和老師聊聊今天。"],
            ["黑板", 0, 2.1, -3.2, [0, 1.65, 1.5], "Today’s topic: Tell me about your day.", direct],
            ["老師的桌子", 0, 1.2, 0, [0, 1.65, 2.2], "開始與 AI 老師練習。", direct],
            ["書架", -2.4, 1.8, -2.8, [-1.7, 1.65, 1], "挑選現有學習教材。", "/learn/"],
          ]
        : [
            ["照片牆", 1.65, 2.1, -3.25, [1.5, 1.65, 0.3], "開啟你的真實拍立得與便利貼收藏。", "/notes"],
            ["書桌", 1.8, 1.15, -2.1, [1.4, 1.65, 0.8], "回顧生活紀錄。", "/notes"],
            ["檯燈", 2.5, 1.55, -2.1, [1.4, 1.65, 0.8], "點亮或關閉檯燈。", null, true],
            ["床", -1.9, 0.85, -1.2, [-1.1, 1.65, 1.8], "在自己的房間休息一下。"],
            ["Mia", -0.72, 2.02, -0.75, [0.2, 1.65, 1.6], "朋友 Mia 來家裡坐坐，聊聊日常。"],
          ];
  entries.push(...decorateRoom(id, mesh, THREE));

  {
    // Host portrait in every room. Home uses full-body Mia standing on the
    // open rug, clear of the desk/photo wall so she never merges with the
    // furniture; cafe keeps the half-body cutout behind the counter.
    const teacher = id === "classroom";
    const home = id === "home";
    const portrait = new THREE.TextureLoader().load(
      "/tide/" + (teacher ? "Teacher" : home ? "MiaFull" : "Mia") + ".webp",
      schedule,
    );
    portrait.colorSpace = THREE.SRGBColorSpace;
    const actor = new THREE.Mesh(
      new THREE.PlaneGeometry(teacher ? 1.23 : home ? 0.68 : 0.825, teacher ? 1.88 : home ? 1.86 : 1.1),
      new THREE.MeshBasicMaterial({ map: portrait, transparent: true, alphaTest: 0.15, side: THREE.DoubleSide }),
    );
    actor.position.set(
      ...(teacher ? [1.19, 0.99, -1.72] : home ? [-0.15, 0.95, -0.75] : [-0.24, 1.63, -0.41]),
    );
    actor.castShadow = true;
    scene.add(actor);
    if (home) {
      const shadow = new THREE.Mesh(
        new THREE.CircleGeometry(0.42, 32),
        new THREE.MeshBasicMaterial({ color: 0x5b4632, transparent: true, opacity: 0.32, depthWrite: false }),
      );
      shadow.rotation.x = -Math.PI / 2;
      shadow.scale.set(1, 0.45, 1);
      shadow.position.set(-0.15, 0.06, -0.72);
      scene.add(shadow);
    }
  }
  return { entries, photoFrames, lamp };
}
