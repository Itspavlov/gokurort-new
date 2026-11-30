import sys
OUT=sys.argv[1] if len(sys.argv)>1 else 'online_test.html'
REAL=len(sys.argv)>2
s=open('online.html').read()
a="  lobbyStart();\n});"
assert s.count(a)==1
hook="""  window.__t = { get VOICE(){return VOICE}, CER, CAMC, camera, cerBqTarget, CPOSE, POD, cerPath, kartExit, raceResolve, cerStart, get audio(){return audio}, get S(){return S}, get hero(){return hero}, get vendor(){return vendor}, scene, ONLINE, vState, sandY, boat, sharks, input, ctl, tasks, center, camFwd,
    get arrived(){return arrived}, set arrived(v){arrived=v}, get camMode(){return camMode}, get seller(){return seller}, shk, BOAT_DOCK, SEAT, SEAT2,
    pickShark, doPush, doThrow, throwAt, fallIn, hardReset, refreshUi, computeAction, guide, get T(){return T}, marker, goBtn, pushBtn, get feedHandler(){return feedHandler}, CAR, OW, carBoard, carWorld, carLocal, owBlocked, owTreeAt, carBlocked, carPress, owFree, owRoadNear, get camYaw(){return camYaw}, get ctlMode(){return ctl.mode}, sun, KART, RACE, AR, arCls, arProg, arM, kartBoard, kartPress, kartThrow, kartTeleport, kLocal, kWorld, kartBoxC, kartHT, kartPark, kartCrash, kAng, kartRibbonPts, arenaPush, arBoxField, setCamYaw(v){camYaw=v}, TP, TM, TPOSE, tmPress, groundY, ONLINEx: ONLINE, vStatex: vState, RC, rcPress, car2OnPeer, carOnPeer, get vendor(){return vendor}, get ONLINEo(){return ONLINE}, get ctl(){return ctl} };
  lobbyStart();
});"""
s=s.replace(a,hook)
if not REAL: s=s.replace("|| (((navigator.hardwareConcurrency","|| 'low' || (((navigator.hardwareConcurrency",1)
if not REAL: s=s.replace("function reparent(obj, parent) {\n  const wy = worldYaw(obj); parent.attach(obj);\n  obj.rotation.set(0, wy - (parent === scene ? 0 : parent.rotation.y), 0);\n}","function reparent(obj, parent) { obj.parent = parent; }")
assert REAL or "obj.parent = parent" in s
open(OUT,'w').write(s)
if REAL:
    a2="  cerCam(dt);\n"; assert s.count(a2)==1
    s=s.replace(a2,a2+"  if (window.__camO) { camera.position.set(...window.__camO.p); camera.lookAt(...window.__camO.l); }\n")
    open(OUT,'w').write(s)
print('ok')
