/* Real-looking people: Microsoft Rocketbox avatars (MIT, Copyright (c) 2020 Microsoft) with their idle/walk mocap.
   The loaders and bone helpers are adapted from OILROT's humans.js in this repo. Sitting, waving, working and carrying are
   procedural layers on top of the idle clip. */
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

export const LOOKS = [['m02', 'm'], ['f01', 'f'], ['m03', 'm'], ['f03', 'f'], ['m05', 'm'], ['f04', 'f'], ['m06', 'm'], ['f05', 'f'], ['m04', 'm']];
const UP = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();

// keep bone rotations and the root's own motion; bone translations would force the mocap body's proportions
export function prepClips(gltf, pre) {
  const out = {};
  for (const c of gltf.animations) {
    const tracks = c.tracks.filter(t => { const [node, prop] = t.name.split('.'); if (prop === 'scale' || /Nub$/.test(node)) return false; return node === 'Bip01' || prop === 'quaternion'; });
    const clip = new THREE.AnimationClip(c.name.replace(/^[MF]_/, ''), c.duration, tracks); clip.optimize(); out[clip.name] = clip;
  }
  const rp = out.Idle && out.Idle.tracks.find(t => t.name === 'Bip01.position');
  out._rootY = rp ? rp.values[1] : 0.9;
  return out;
}
export function boneMap(root) {
  const b = {}; root.traverse(o => { if (o.isBone) b[o.name] = o; });
  const g = n => b['Bip01_' + n] || b['Bip01 ' + n];
  return {
    pelvis: g('Pelvis'), spine: g('Spine'), neck: g('Neck'), head: g('Head'),
    lUp: g('L_UpperArm'), lFore: g('L_Forearm'), lHand: g('L_Hand'), rUp: g('R_UpperArm'), rFore: g('R_Forearm'), rHand: g('R_Hand'),
    lThigh: g('L_Thigh'), lCalf: g('L_Calf'), lFoot: g('L_Foot'), rThigh: g('R_Thigh'), rCalf: g('R_Calf'), rFoot: g('R_Foot'),
  };
}
// outer group at the feet, facing +Z
export function makeTemplate(gltf, sex, clips) {
  const scene = gltf.scene;
  const root = scene.children.find(o => o.name.startsWith('AV_')) || scene.children[0];
  root.name = 'Bip01'; scene.updateMatrixWorld(true);
  const bm = boneMap(scene);
  const l = bm.lThigh.getWorldPosition(new THREE.Vector3()), r = bm.rThigh.getWorldPosition(new THREE.Vector3());
  const fwd = new THREE.Vector3().subVectors(l, r).cross(UP).setY(0).normalize();
  const facing = new THREE.Group(); facing.name = 'facing'; facing.rotation.y = -Math.atan2(fwd.x, fwd.z);
  const lift = new THREE.Group(); lift.name = 'lift'; lift.position.y = root.position.y - clips._rootY;
  scene.remove(root); lift.add(root); facing.add(lift);
  const outer = new THREE.Group(); outer.add(facing); outer.userData.sex = sex;
  outer.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
    for (const m of (Array.isArray(o.material) ? o.material : [o.material])) {
      if (/opacity/.test(m.name)) { m.alphaTest = 0.45; m.transparent = false; m.side = THREE.DoubleSide; }
      m.envMapIntensity = 0.45;
    }
  });
  return outer;
}
export function instantiate(template, clips) {
  const o = SkeletonUtils.clone(template);
  const mixer = new THREE.AnimationMixer(o), actions = {};
  for (const [n, c] of Object.entries(clips)) if (n[0] !== '_') actions[n] = mixer.clipAction(c);
  return { o, mixer, actions, bones: boneMap(o), cur: null };
}
// rotate a bone (world space) so bone->child points along dir
export function aimBone(bone, child, dir) {
  if (!bone || !child) return;
  bone.getWorldPosition(_a); child.getWorldPosition(_b);
  _c.subVectors(_b, _a); if (_c.lengthSq() < 1e-10) return; _c.normalize();
  _q.setFromUnitVectors(_c, _d.copy(dir).normalize());
  bone.getWorldQuaternion(_q2); _q2.premultiply(_q);
  bone.parent.getWorldQuaternion(_q3);
  bone.quaternion.copy(_q3.invert().multiply(_q2)); bone.updateMatrixWorld(true);
}
