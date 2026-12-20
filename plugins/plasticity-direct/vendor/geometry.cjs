/* Geometry module from Mesteriis/plasticity-mcp, 0bcbe2ae6f921d4f666455ba0a32818bec6ce972
   MIT, (c) 2026 Aleksand Meshchriakov. See LICENSE.txt in this directory.
   Built for Windows. Unused remote transports replaced by a disabled stub. */
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// <stdin>
var stdin_exports = {};
__export(stdin_exports, {
  NATIVE_VIEWPORT_CAPTURE: () => NATIVE_VIEWPORT_CAPTURE,
  PlasticityOperations: () => PlasticityOperations,
  PlasticityRuntime: () => PlasticityRuntime
});
module.exports = __toCommonJS(stdin_exports);

// work/adapter/src/plasticity/helix-turns.ts
function requireWholeHelixTurns(turns) {
  const whole = Math.round(turns);
  if (!Number.isFinite(turns) || whole < 1 || Math.abs(turns - whole) > 1e-9) {
    throw new Error("Fractional Helix turns are unsupported; choose dimensions and pitch giving a positive whole number of turns");
  }
  return whole;
}

// work/adapter/src/plasticity/operations.ts
var import_node_crypto7 = require("node:crypto");
var import_node_fs = require("node:fs");
var import_promises = require("node:fs/promises");
var import_node_path = require("node:path");

// work/adapter/src/plasticity/viewport-capture.ts
var NATIVE_VIEWPORT_CAPTURE = `function () {
  if (this.executor?.isBusy) throw new Error('Plasticity is busy');
  const viewports = Array.from(this.viewports ?? []);
  if (viewports.length !== 1) throw new Error('Viewport capture requires exactly one native viewport');
  const viewport = viewports[0];
  const renderer = viewport.renderer;
  const canvas = renderer?.domElement;
  if (renderer?.isWebGLRenderer !== true || typeof viewport.setNeedsRender !== 'function' ||
      typeof viewport.handleRender !== 'function' || typeof canvas?.toDataURL !== 'function') {
    throw new Error('Verified native viewport capture is unavailable');
  }
  const context = renderer.getContext();
  if (!context || context.isContextLost()) throw new Error('Native viewport WebGL context is lost');
  const before = renderer.info?.render?.frame;
  const previousTime = viewport.lastFrameNumber;
  if (!Number.isInteger(before) || before < 0 || !Number.isFinite(previousTime)) {
    throw new Error('Native viewport frame counters are unavailable');
  }
  if (!Number.isInteger(canvas.width) || !Number.isInteger(canvas.height) ||
      canvas.width < 1 || canvas.height < 1 || canvas.width * canvas.height > 32000000) {
    throw new Error('Native viewport dimensions are invalid');
  }
  viewport.setNeedsRender();
  viewport.handleRender(performance.now());
  const after = renderer.info.render.frame;
  if (!Number.isInteger(after) || after <= before ||
      !(viewport.lastFrameNumber > previousTime) || viewport.needsRender !== false || renderer.getContext() !== context || context.isContextLost()) {
    throw new Error('Native viewport did not complete a fresh frame');
  }
  // Native rendering can advance camera controls while RAF is suspended.
  for (const tag of this.__plasticityMcpDistanceOverlays?.values() ?? []) tag.refreshLabels?.();
  // Serialize synchronously after drawing, before a non-preserved buffer is discarded.
  const dataUrl = canvas.toDataURL('image/png');
  if (context.isContextLost()) throw new Error('Native viewport WebGL context was lost during capture');
  if (!dataUrl.startsWith('data:image/png;base64,')) throw new Error('Native viewport returned no PNG frame');
  return { data: dataUrl.slice('data:image/png;base64,'.length), width: canvas.width,
    height: canvas.height, rendererHidden: document.hidden, freshFrame: true };
}`;

// work/adapter/src/plasticity/native-function.ts
var accessFactory = `function(editor) {
  const setOffsetVertices = (factory, snaps) => {
    factory.vertices = snaps.map(snap => snap.model);
    if (!factory._vertices || !Array.isArray(factory._vertices.views)) throw new Error('Native shell-vertex ownership bridge is unavailable');
    factory._vertices.views = snaps.map(snap => ({ parentItem: snap.item, position: snap.position }));
  };
  if (!editor.geo?.read?.geometryModel || editor.geo.geometryModel) {
    return { db: editor.db, geo: editor.geo, selection: editor.selection?.selected,
      configureOffsetVertices(factory, snaps, _kernel) { setOffsetVertices(factory, snaps); },
      createUnjoinFactory(ShellFactory, _SheetFactory, shells) {
        const factory = new ShellFactory(editor);
        factory.shells = shells;
        return factory;
      },
      pointSnapEntries() { return editor.snaps.cache.entries ?? []; },
      findRadiusSnap(_item, bodyId, entityId) {
        for (const entry of editor.snaps.cache.entries ?? []) {
          for (let index = 0; index < (entry.positions?.length ?? 0) / 3; index += 1) {
            const snap = entry.lookup(index);
            if (!['EdgePointSnap', 'CurveSegmentMidpointSnap'].includes(snap?.constructor?.name)) continue;
            if (editor.db.lookupStableId(snap.item?.versionId) === bodyId && Number(snap.model?.Id?.()) === entityId) return snap;
          }
        }
      },
      configureSectionCut(factory, target, face) { factory.target = target; factory.face = face; },
      completeGroupMove(_referenceMeshCount) {},
      async calculateBoolean(factory) {
        const result = await factory.calculate(factory.partition);
        return { bodies: Array.isArray(result) ? result : [result].filter(Boolean), noEffect: false };
      },
      isReferenceMesh(value) { return value?.constructor?.name === 'Empties_ObjectEmpty'; },
      temporaryModelData(model, versionId, stableId) { return { model, cvs: model.GetCVs(), versionId, stableId }; },
      addTemporaryItem(geometry, job, view) { return geometry.addItem(job.model, job.cvs, view, job.stableId, 'user'); },
      setDeformationFaces(factory, source, target) { factory.sourceFace = source; factory.targetFace = target; },
      configureCurveKnot(factory, nativeParameter) {
        const model = factory._segment?.model;
        if (!model) throw new Error('Native Insert Knot model bridge is unavailable');
        factory._segment.model = new Proxy(model, {
          get(target, key) {
            if (key === 'InsertKnot') return () => target.InsertKnot(nativeParameter);
            const value = Reflect.get(target, key, target);
            return typeof value === 'function' ? value.bind(target) : value;
          },
        });
      },
      configureCurveSplit(factory, segment, normalizedParameter) {
        factory.segment = segment;
        const model = factory._segment?.model;
        if (!model) throw new Error('Native Split Segment model bridge is unavailable');
        factory._segment.model = new Proxy(model, {
          get(target, key) {
            if (key === 'SplitAt') return () => target.SplitAt(normalizedParameter);
            const value = Reflect.get(target, key, target);
            return typeof value === 'function' ? value.bind(target) : value;
          },
        });
      },
      bridgeVertex(_wire, vertex) { return vertex; },
      initializeBridge(factory, first, second, kind) {
        if (kind === 'vertex') { factory.vertex1 = first; factory.vertex2 = second; }
        else { factory.edge1 = first; factory.edge2 = second; factory.pickClosestVertices(); }
      },
      flipBridgeEnd(factory, end) { const key = 'side' + end; factory[key] = !factory[key]; },
      slideDirection(direction) { return direction; },
      slideDirections(factory) { return factory.orientation; },
      setCurveControlPoints(factory, vertices, cvs) {
        if (vertices.length) factory.vertices = vertices;
        if (cvs.length) factory.cvs = cvs;
      }
    };
  }
  const geometry = editor.geo;
  const selected = editor.selection?.selected;
  const selection = {};
  for (const name of ['addGroup', 'addEmpty', 'addCurve', 'addFace', 'addEdge', 'addCurveCV', 'addVertex', 'addMeasurement']) {
    selection[name] = item => selected.add(item);
  }
  return {
    selection,
    configureOffsetVertices(factory, snaps, kernel) {
      setOffsetVertices(factory, snaps);
      // The 26.2 station walker can reject branching shell vertices. Compute
      // stations on each incident edge with native carrier arc lengths instead.
      // Keep the factory's report commit, constraints, remap and history hooks.
      factory.calculate = async function () {
        const stations = new Map();
        const tolerance = 1e-12;
        const distance = this.distance;
        if (!Number.isFinite(distance) || distance <= 0) throw new Error('Native vertex offset requires a positive distance');
        for (const vertex of this._vertices.models) {
          const point = vertex.GetPoint();
          const incident = vertex.GetEdges();
          const edges = new Map();
          for (const collection of [incident.in, incident.out]) {
            if (!collection || typeof collection.Size !== 'function') throw new Error('Native incident shell edges are unavailable');
            for (let index = 0; index < collection.Size(); index += 1) {
              const edge = collection.Get(index);
              edges.set(edge.Id(), edge);
            }
          }
          for (const [id, edge] of edges) {
            const length = edge.FindLength().length;
            if (!Number.isFinite(length) || distance >= length) throw new Error('Vertex offset must be shorter than every incident edge');
            const curve = edge.GetCurve().curve;
            const start = edge.Denormalize(0), end = edge.Denormalize(1);
            const lengthAt = t => {
              const parameter = edge.Denormalize(t);
              const value = curve.GetLength(Math.min(start, parameter), Math.max(start, parameter));
              if (!Number.isFinite(value) || value < 0) throw new Error('Native edge arc length is unavailable');
              return value;
            };
            if (!Number.isFinite(start) || !Number.isFinite(end) || Math.abs(lengthAt(1) - length) > Math.max(tolerance, length * 1e-8)) {
              throw new Error('Native carrier interval does not match the trimmed edge length');
            }
            let endpoints = 0;
            for (const endpoint of [0, 1]) {
              const p = edge.GetPointAndTangent(endpoint).position;
              if ((p.x - point.x) ** 2 + (p.y - point.y) ** 2 + (p.z - point.z) ** 2 > tolerance ** 2) continue;
              endpoints += 1;
              const target = endpoint === 0 ? distance : length - distance;
              let lower = 0, upper = 1, parameter = 0.5, error = Infinity;
              for (let iteration = 0; iteration < 64; iteration += 1) {
                parameter = (lower + upper) / 2;
                const measured = lengthAt(parameter);
                error = Math.abs(measured - target);
                if (error <= tolerance) break;
                if (measured < target) lower = parameter; else upper = parameter;
              }
              if (error > tolerance || parameter <= 0 || parameter >= 1) throw new Error('Native vertex-offset station did not converge');
              const parameters = stations.get(id) ?? [];
              if (!parameters.some(value => Math.abs(value - parameter) <= 1e-12)) parameters.push(parameter);
              stations.set(id, parameters);
            }
            if (!endpoints) throw new Error('Native incident edge has no matching vertex endpoint');
          }
        }
        const edgeIds = [], parameters = [];
        for (const [id, values] of stations) for (const parameter of values.sort((a, b) => a - b)) {
          edgeIds.push(id); parameters.push(parameter);
        }
        if (!edgeIds.length) throw new Error('Native vertex offset has no split stations');
        const result = await new kernel.Operation(kernel.Context.Get()).SplitEdges_async(Int32Array.from(edgeIds), Float64Array.from(parameters));
        if (!result.report || result.vertices?.length !== parameters.length) throw new Error('Native vertex offset did not split every station');
        return result.report;
      };
    },
    createUnjoinFactory(_ShellFactory, SheetFactory, shells) {
      // 26.2 kernel unjoin rejects the inner shell of a closed hollow Solid.
      // Extract each native face, then replace the inputs in one native commit.
      const factory = new SheetFactory(editor);
      const faces = shells.flatMap(shell => Array.from({ length: shell.high.faces.length }, (_, index) => shell.high.faces.get(index)));
      const calculate = factory.calculate.bind(factory);
      Object.defineProperty(factory, 'originalItems', { value: shells });
      factory.calculate = async function (...args) {
        const results = [];
        for (const face of faces) {
          this.faces = [face];
          const result = await calculate(...args);
          results.push(...(Array.isArray(result) ? result : [result]));
        }
        if (results.length !== faces.length || results.some(model => model?.GetFaces?.().Size?.() !== 1)) {
          throw new Error('Native shell unjoin did not extract one Sheet per face');
        }
        return results;
      };
      return factory;
    },
    pointSnapEntries() {
      const batch = editor.snapScene._pointBatch;
      if (batch.positionss.length !== batch.lookups.length) throw new Error('Native point-snap batch is inconsistent');
      return batch.positionss.map((positions, index) => ({ positions, lookup: batch.lookups[index] }));
    },
    findRadiusSnap(item, _bodyId, entityId) {
      const edges = item.view.high?.edges;
      const views = item.view.constructor.name === 'Wire' ? Array.from(item.view.segments) : Array.from({ length: edges.length }, (_, index) => edges.get(index));
      const matches = views.filter(view => Number(view.entityId) === entityId);
      if (matches.length !== 1) throw new Error('Native circular-edge view is missing or ambiguous');
      return editor.snaps.lookupById(matches[0].versionId);
    },
    configureSectionCut(factory, target, face) { factory.shells = [target]; factory.faces = [face]; },
    completeGroupMove(referenceMeshCount) { if (referenceMeshCount) selected.removeAll(); },
    async calculateBoolean(factory, Solid) {
      const report = await factory.calculateBoolean();
      if (!ArrayBuffer.isView(report.results) || !Number.isInteger(report.results.length)) throw new Error('Native Boolean report has no result body IDs');
      const bodies = Array.from(report.results, id => {
        if (!Number.isInteger(id) || !Solid.Exists(id)) throw new Error('Native Boolean result body is unavailable');
        return Solid.View(id);
      });
      return { bodies, noEffect: bodies.length === 0 };
    },
    isReferenceMesh(value) { return value?.constructor?.name === 'ObjectEmpty'; },
    temporaryModelData(model, versionId, stableId) { return { model, versionId, stableId }; },
    addTemporaryItem(geometry, job, view) { return geometry.addItem(job.model, view, job.stableId, 'user'); },
    setDeformationFaces(factory, source, target) { factory.source = source; factory.target = target; },
    configureCurveKnot(factory, nativeParameter) { factory.param = nativeParameter; },
    configureCurveSplit(factory, segment, normalizedParameter) {
      factory.segments = [segment];
      factory.parameters = [normalizedParameter];
    },
    bridgeVertex(wire, vertex) {
      const expected = geometry.lookupTopologyItem(vertex).GetPoint();
      const matches = [];
      for (const segment of wire.segments) {
        const edge = geometry.lookupTopologyItem(segment);
        for (const t of [0, 1]) {
          const point = edge.GetPointAndTangent(t).position;
          if ((point.x - expected.x) ** 2 + (point.y - expected.y) ** 2 + (point.z - expected.z) ** 2 <= 1e-18) matches.push({ segment, t });
        }
      }
      if (matches.length !== 1) throw new Error('Native bridge vertex has no unique adjacent segment');
      return matches[0];
    },
    initializeBridge(factory, first, second, kind) {
      factory.start = kind === 'vertex' ? first.segment : first;
      factory.end = kind === 'vertex' ? second.segment : second;
      factory.trim = false;
      if (kind === 'vertex') { factory.t1 = first.t; factory.t2 = second.t; }
      else factory.pickClosestEnds();
      factory.pickClosestSenses();
    },
    flipBridgeEnd(factory, end) { const key = 't' + end; factory[key] = 1 - factory[key]; },
    // Live 26.2 native DirectionKind enum: PosU = 0, NegU = 1.
    slideDirection(direction) {
      if (direction === 'posU') return 0;
      if (direction === 'negU') return 1;
      throw new Error('Unsupported native slide direction');
    },
    slideDirections(factory) {
      const orientation = factory.orientation;
      return {
        posU: orientation.directions[orientation.directionKinds.indexOf(0)],
        negU: orientation.directions[orientation.directionKinds.indexOf(1)],
      };
    },
    setCurveControlPoints(factory, vertices, cvs) { factory.controlPoints = [...vertices, ...cvs]; },
    geo: {
      get geometryModel() { return geometry.read.geometryModel; },
      get automatics() { return geometry.read.automatics; },
      get primaryPartition() { return geometry.primaryPartition; },
      makeTemporary(...args) { return geometry.makeTemporary(...args); },
    },
    db: {
      get version() { return editor.db.version; },
      nodes: editor.nodes,
      groups: editor.groups,
      empties: editor.empties,
      materials: editor.materials,
      lookupStableId(...args) { return geometry.lookupStableId(...args); },
      lookupTopologyItem(...args) { return geometry.lookupTopologyItem(...args); },
      lookupBodyCollection(...args) { return geometry.lookupBodyCollection(...args); },
      lookupFaceCollection(...args) { return geometry.lookupFaceCollection(...args); },
      lookupEmptyById(...args) { return editor.empties.lookupById(...args); },
      makeTransaction(...args) { return editor.db.makeTransaction(...args); },
      commit: editor.db.commit.bind(editor.db),
    },
  };
}`;
function nativeFunction(parts, ...values) {
  const source = parts.reduce((text, part, index) => text + part + (index < values.length ? String(values[index]) : ""), "");
  return `function (...args) {
    const nativeApi = (${accessFactory})(this);
    return (${source}).apply(this, args);
  }`;
}

// local:in-app
var CdpClient = class {
  static connect() {
    throw new Error("Disabled remote transport");
  }
};

// work/adapter/src/plasticity/native-bounds.ts
var NATIVE_BODY_BOUNDS = `function(kernel) {
  let evaluator;
  const supportsExtrema = typeof kernel?.Eval?.prototype?.Extremes === 'function';
  return (model, bodyType) => {
    if (!['Solid', 'Sheet'].includes(bodyType) || !supportsExtrema) {
      return { box: typeof model?.FindBox === 'function' ? model.FindBox() : null, method: 'native-box' };
    }
    const id = typeof model?.Id === 'function' ? model.Id() : NaN;
    if (!Number.isInteger(id) || id <= 0 || id > 2147483647) throw new Error('Native body identity unavailable for extrema');
    evaluator ??= new kernel.Eval(kernel.Context.Get());
    // Each topology needs a primary/secondary/tertiary direction triad.
    const directions = Float64Array.from([
      1,0,0, 0,1,0, 0,0,1, -1,0,0, 0,1,0, 0,0,1,
      0,1,0, 1,0,0, 0,0,1, 0,-1,0, 1,0,0, 0,0,1,
      0,0,1, 1,0,0, 0,1,0, 0,0,-1, 1,0,0, 0,1,0,
    ]);
    const result = evaluator.Extremes(Int32Array.from(Array(6).fill(id)), directions);
    const points = Array.from(result?.extremes ?? []);
    const errors = Array.from(result?.errors ?? []);
    if (result?.ok !== 6 || errors.length !== 6 || errors.some(code => code !== 0) ||
        points.length !== 18 || points.some(value => !Number.isFinite(value))) {
      throw new Error('Native body extrema evaluation failed');
    }
    const min = { x: points[3], y: points[10], z: points[17] };
    const max = { x: points[0], y: points[7], z: points[14] };
    if (['x', 'y', 'z'].some(axis => min[axis] > max[axis])) throw new Error('Native body extrema are inverted');
    return { box: { min, max }, method: 'native-extrema' };
  };
}`;

// work/adapter/src/plasticity/native-discovery.ts
var import_node_crypto = require("node:crypto");

// work/adapter/src/plasticity/native-enums.ts
var NATIVE_ENUM_CONTRACTS = {
  "CurveType": {
    "0": "Polyline",
    "1": "NURBS",
    "Polyline": 0,
    "NURBS": 1
  },
  "RebuildFaceMethod": {
    "0": "Refit",
    "1": "ExplicitControl",
    "Refit": 0,
    "ExplicitControl": 1
  },
  "TopologyLandmark": {
    "0": "Vertex",
    "1": "EdgeStart",
    "2": "EdgeQuarter",
    "3": "EdgeHalf",
    "4": "EdgeThreeQuarters",
    "5": "EdgeCenter",
    "6": "FaceCenter",
    "7": "Edge",
    "8": "Face",
    "9": "Body",
    "10": "TopAxis",
    "11": "MidAxis",
    "12": "BottomAxis",
    "Vertex": 0,
    "EdgeStart": 1,
    "EdgeQuarter": 2,
    "EdgeHalf": 3,
    "EdgeThreeQuarters": 4,
    "EdgeCenter": 5,
    "FaceCenter": 6,
    "Edge": 7,
    "Face": 8,
    "Body": 9,
    "TopAxis": 10,
    "MidAxis": 11,
    "BottomAxis": 12
  },
  "EvalSurfaceContinuityMeasurements_refresh": {
    "Incremental": 22562,
    "Samples": 100
  }
};

// work/adapter/src/plasticity/native-discovery.ts
var SELECT_EDITOR_PROTOTYPE = `function () {
  const matches = this.filter(fn => fn.name === 'Editor' && fn.prototype &&
    ['open', 'save', 'exec'].every(key => typeof fn.prototype[key] === 'function'));
  if (matches.length !== 1) throw new Error('Native Editor constructor is missing or ambiguous');
  return matches[0].prototype;
}`;
var SELECT_STORE_EDITOR = `function () {
  const matches = this.filter(editor => editor.geo?.read?.geometryModel &&
    !editor.geo.geometryModel && editor.nodes && editor.groups && editor.empties &&
    typeof editor.geo.lookupStableId === 'function');
  if (matches.length !== 1) throw new Error('Native store editor is missing or ambiguous');
  return matches[0];
}`;
var SELECT_NATIVE_ROOTS = `function (contracts) {
  const kernels = [], enums = {};
  const entries = Object.entries(contracts);
  for (const object of this) {
    const context = Object.getOwnPropertyDescriptor(object, 'Context')?.value;
    const evaluate = Object.getOwnPropertyDescriptor(object, 'Eval')?.value;
    if (typeof context?.Get === 'function' && typeof evaluate === 'function') kernels.push(object);
    for (const [name, contract] of entries) {
      if (enums[name]) continue;
      const expected = Object.entries(contract);
      if (!expected.every(([key, value]) => Object.getOwnPropertyDescriptor(object, key)?.value === value)) continue;
      if (Object.keys(object).length === expected.length) enums[name] = object;
    }
  }
  if (kernels.length !== 1) throw new Error('Native kernel namespace is missing or ambiguous (' + kernels.length + ' candidates)');
  return { kernel: kernels[0], enums };
}`;
var SELECT_STORE_BINDINGS = `function (editor, roots) {
  const bindings = {};
  const byName = new Map();
  const extras = new Set(['ConstructionPlaneDatabase', 'ConstructionPlaneSnap', 'ImporterExporter',
    'LineSegmentHelper', 'CurvatureMeasurement', 'Target', 'makeAxisAlignedMeasurementPath', 'cplane2basis', 'evalCurvatureMeasurements', 'evalSurfaceContinuityMeasurements']);
  for (const fn of this) {
    if (!fn.name || (!extras.has(fn.name) && !/(?:Factory|Command)$/.test(fn.name))) continue;
    if (/^[A-Z]/.test(fn.name) && !fn.prototype) continue;
    const matches = byName.get(fn.name) ?? [];
    matches.push(fn); byName.set(fn.name, matches);
  }
  for (const [name, matches] of byName) if (matches.length === 1) bindings[name] = matches[0];
  for (const [name, value] of Object.entries(roots.kernel)) {
    if (value && (typeof value === 'object' || typeof value === 'function')) bindings[name] = value;
  }
  for (const [name, value] of Object.entries(editor.commands)) if (typeof value === 'function') bindings[name] = value;
  // 26.2 unified or renamed these factories. Call-local API adapters normalize
  // the changed control-point and bridge contracts; commands keep the real editor.
  for (const [legacy, current] of Object.entries({
    PossiblyBooleanSphereFactory: 'SphereFactory',
    PossiblyBooleanCylinderFactory: 'CylinderFactory',
    MultiCutFactory: 'CutFactory',
    RealizeInstanceFactory: 'RealizeFactory',
    MultiMoveControlPointFactory: 'MoveControlPointFactory',
    MultiRotateControlPointFactory: 'RotateControlPointFactory',
    MultiScaleControlPointFactory: 'ScaleControlPointFactory',
    MultiSlideControlPointFactory: 'SlideControlPointFactory',
    BridgeEdgeFactory: 'BridgeCurveFactory',
    BridgeVertexFactory: 'BridgeCurveFactory',
    BridgeSurfaceWithPreviewFactory: 'BridgeSurfaceFactory',
    DeleteEdgeFactory: 'DissolveEdgeFactory',
    DeleteEdgeCommand: 'DeleteRedundantTopologyCommand',
  })) if (!bindings[legacy] && bindings[current]) bindings[legacy] = bindings[current];
  // ConvertCommand became selection-only in 26.2. Geometry conversion must use
  // a native geometry command so committing its factory records Undo history.
  if (bindings.ConvertControlPointCommand) bindings.ConvertCommand = bindings.ConvertControlPointCommand;
  // These aliases were checked against the legacy module and live native models.
  bindings.kernel_Solid = roots.kernel.SolidBody;
  bindings.kernel_Sheet = roots.kernel.SheetBody;
  bindings.pk_default = { a: roots.kernel };
  Object.assign(bindings, roots.enums);
  const camera = Array.from(editor.viewports)[0]?.camera;
  if (!camera) throw new Error('Native viewport camera is unavailable');
  bindings.Vector3 = camera.position.constructor;
  bindings.Quaternion = camera.quaternion.constructor;
  bindings.Matrix4 = camera.matrixWorld.constructor;
  const vectors = this.filter(fn => fn.name === 'Vector2' && fn.prototype?.isVector2 === true);
  if (vectors.length === 1) bindings.Vector2 = vectors[0];
  for (const name of ['ConstructionPlaneDatabase', 'Vector3', 'Quaternion', 'Matrix4']) {
    if (typeof bindings[name] !== 'function') throw new Error('Native core binding is unavailable: ' + name);
  }
  return bindings;
}`;
function objectId(result) {
  if (result.exceptionDetails) {
    throw new Error(`Plasticity native discovery failed: ${result.exceptionDetails.exception?.description ?? result.exceptionDetails.text}`);
  }
  const id = result.result?.objectId ?? result.objects?.objectId;
  if (!id) throw new Error("Plasticity native discovery returned no object");
  return id;
}
async function discoverStoreBindings(client) {
  const temporary = `plasticity-discovery-${(0, import_node_crypto.randomUUID)()}`;
  const retained = `plasticity-bindings-${(0, import_node_crypto.randomUUID)()}`;
  let complete = false;
  const send = async (method, params) => objectId(await client.send(method, params));
  try {
    const functionPrototype = await send("Runtime.evaluate", { expression: "Function.prototype", objectGroup: temporary });
    const functions = await send("Runtime.queryObjects", { prototypeObjectId: functionPrototype, objectGroup: temporary });
    const editorPrototype = await send("Runtime.callFunctionOn", { objectId: functions, functionDeclaration: SELECT_EDITOR_PROTOTYPE, objectGroup: temporary });
    const editors = await send("Runtime.queryObjects", { prototypeObjectId: editorPrototype, objectGroup: temporary });
    const editorId = await send("Runtime.callFunctionOn", { objectId: editors, functionDeclaration: SELECT_STORE_EDITOR, objectGroup: retained });
    const plainPrototype = await send("Runtime.evaluate", { expression: "Object.prototype", objectGroup: temporary });
    const objects = await send("Runtime.queryObjects", { prototypeObjectId: plainPrototype, objectGroup: temporary });
    const roots = await send("Runtime.callFunctionOn", {
      objectId: objects,
      functionDeclaration: SELECT_NATIVE_ROOTS,
      arguments: [{ value: NATIVE_ENUM_CONTRACTS }],
      objectGroup: temporary
    });
    const catalog = await send("Runtime.callFunctionOn", {
      objectId: functions,
      functionDeclaration: SELECT_STORE_BINDINGS,
      arguments: [{ objectId: editorId }, { objectId: roots }],
      objectGroup: retained
    });
    const properties = await client.send("Runtime.getProperties", { objectId: catalog, ownProperties: true, accessorPropertiesOnly: false });
    const bindings = /* @__PURE__ */ new Map();
    for (const property of properties.result) if (property.value?.objectId) bindings.set(property.name, property.value.objectId);
    await client.send("Runtime.releaseObject", { objectId: catalog });
    complete = true;
    return { editorId, bindings };
  } finally {
    await client.send("Runtime.releaseObjectGroup", { objectGroup: temporary }).catch(() => void 0);
    if (!complete) await client.send("Runtime.releaseObjectGroup", { objectGroup: retained }).catch(() => void 0);
  }
}

// work/adapter/src/plasticity/runtime.ts
var NATIVE_STATE_READ_TIMEOUT_MS = 3e5;
var LONG_NATIVE_IMPORT_TIMEOUT_MS = 3e5;
function mutationOutcomeIsUncertain(error) {
  if (!(error instanceof Error)) return false;
  return /^(?:CDP request timed out:|CDP connection (?:is closed|closed before the request completed))/i.test(error.message);
}
var PlasticityRuntime = class _PlasticityRuntime {
  client;
  target;
  editorId;
  bindings = /* @__PURE__ */ new Map();
  operationTail = Promise.resolve();
  uncertain = false;
  connectClient;
  constructor(client, target, editorId, connectClient = CdpClient.connect) {
    this.client = client;
    this.target = target;
    this.editorId = editorId;
    this.connectClient = connectClient;
  }
  static async connect(target) {
    const client = await CdpClient.connect(target.webSocketDebuggerUrl);
    const runtime = new _PlasticityRuntime(client, target, "", CdpClient.connect);
    try {
      await client.send("Runtime.enable");
      await runtime.refreshNativeReferences();
      return runtime;
    } catch (error) {
      runtime.close();
      throw error;
    }
  }
  getCapabilities() {
    return [...this.bindings.keys()].sort();
  }
  isUncertain() {
    return this.uncertain;
  }
  markUncertain() {
    this.uncertain = true;
  }
  async reconnect() {
    await this.enqueue(async () => {
      if (this.uncertain) throw new Error("Previous mutation outcome is uncertain; reconcile before reconnecting");
      const replacement = await this.connectClient(this.target.webSocketDebuggerUrl);
      const previousClient = this.client;
      const previousEditorId = this.editorId;
      const previousBindings = new Map(this.bindings);
      try {
        await replacement.send("Runtime.enable");
        this.client = replacement;
        this.editorId = "";
        this.bindings.clear();
        await this.refreshNativeReferences();
        previousClient.close();
      } catch (error) {
        if (this.client === replacement) {
          this.client = previousClient;
          this.editorId = previousEditorId;
          this.bindings.clear();
          for (const [name, objectId2] of previousBindings) this.bindings.set(name, objectId2);
        }
        replacement.close();
        throw error;
      }
    });
  }
  async read(functionDeclaration, values = [], timeoutMs) {
    return await this.enqueue(() => this.call(functionDeclaration, [], values, timeoutMs));
  }
  async readNative(functionDeclaration, bindingNames, values = [], timeoutMs) {
    return await this.enqueue(() => this.call(functionDeclaration, bindingNames, values, timeoutMs));
  }
  async mutate(functionDeclaration, bindingNames, values = [], timeoutMs) {
    return await this.enqueue(async () => {
      if (this.uncertain) throw new Error("Previous mutation outcome is uncertain; call reconcile before another mutation");
      try {
        return await this.call(functionDeclaration, bindingNames, values, timeoutMs);
      } catch (error) {
        if (mutationOutcomeIsUncertain(error)) this.uncertain = true;
        throw error;
      }
    });
  }
  async reconcile(timeoutMs = NATIVE_STATE_READ_TIMEOUT_MS) {
    const state = await this.getState(timeoutMs);
    this.uncertain = false;
    return state;
  }
  async getState(timeoutMs = NATIVE_STATE_READ_TIMEOUT_MS) {
    const result = await this.readNative(nativeFunction`function (ConstructionPlaneDatabase, Vector, Quaternion, pk_default) {
      const mm = value => value * 1000;
      const vector = value => [mm(value.x), mm(value.y), mm(value.z)];
      const direction = value => [value.x, value.y, value.z];
      const stableNumber = value => (Object.is(value, -0) ? 0 : value).toPrecision(12);
      const token = value => {
        let hash = 14695981039346656037n;
        for (let index = 0; index < value.length; index += 1) {
          hash ^= BigInt(value.charCodeAt(index));
          hash = BigInt.asUintN(64, hash * 1099511628211n);
        }
        return hash.toString(16).padStart(16, '0');
      };
      const planeDescriptor = (id, nativeId, source, plane) => ({
        id,
        nativeId: String(nativeId),
        name: String(plane.name ?? id),
        source,
        originMm: vector(plane.p),
        normal: direction(plane.n),
        xDirection: direction(plane.x),
        yDirection: direction(plane.y),
      });
      const standardPlaneEntries = [
        ['top', 'Top'],
        ['bottom', 'Bottom'],
        ['left', 'Left'],
        ['right', 'Right'],
        ['front', 'Front'],
        ['back', 'Back'],
      ];
      const planeRecords = standardPlaneEntries.map(([id, key]) => ({
        object: ConstructionPlaneDatabase[key],
        descriptor: planeDescriptor('standard:' + id, key, 'standard', ConstructionPlaneDatabase[key]),
      }));
      const savedSnapshot = this.planes.snapshot();
      const savedIdEntries = savedSnapshot.ids instanceof Map
        ? Array.from(savedSnapshot.ids)
        : Object.entries(savedSnapshot.ids ?? {});
      const savedIds = savedIdEntries.map(([index, nativeId]) => [String(nativeId), Number(index)]);
      for (const [nativeId, index] of savedIds) {
        const plane = savedSnapshot.planes?.[index];
        if (plane) planeRecords.push({
          object: plane,
          descriptor: planeDescriptor('plane:' + nativeId, nativeId, 'saved', plane),
        });
      }
      const planes = planeRecords
        .map(record => record.descriptor)
        .sort((left, right) => (left.source + ':' + left.nativeId).localeCompare(right.source + ':' + right.nativeId));
      const planeStateToken = 'planes:' + token(JSON.stringify(planes.map(plane => [
        plane.id,
        plane.nativeId,
        plane.name,
        plane.source,
        ...plane.originMm.map(stableNumber),
        ...plane.normal.map(stableNumber),
        ...plane.xDirection.map(stableNumber),
        ...plane.yDirection.map(stableNumber),
      ])));
      const viewport = Array.from(this.viewports)[0];
      const active = viewport?.constructionPlane;
      const frameEqual = (left, right) => ['p', 'n', 'x', 'y'].every(key =>
        left?.[key] && right?.[key] && left[key].distanceToSquared(right[key]) <= 1e-24
      );
      const activeRecord = active
        ? (planeRecords.find(record => record.object === active) ?? planeRecords.find(record => frameEqual(record.object, active)))
        : undefined;
      const activePlaneId = activeRecord?.descriptor.id ?? null;
      const activeFrameToken = active
        ? [vector(active.p), direction(active.n), direction(active.x), direction(active.y)].flat().map(stableNumber).join(',')
        : 'none';
      const viewStateToken = ['workplane', activePlaneId ?? 'unregistered', activeFrameToken].join(':');
      // Plasticity's kernel binding never frees the native side of topology
      // wrappers (faces, edges, vertices, collections), even after GC, so
      // every walk of a large document's topology costs hundreds of MB. A
      // body version's topology is immutable: read it once per body view
      // and versionId and reuse it across state reads.
      // Invalidate descriptors from an older adapter even when the body view is unchanged.
      const topologyFormat = 3;
      const readBodyBounds = (${NATIVE_BODY_BOUNDS})(pk_default.a);
      const topologyCacheKey = Symbol.for('plasticity-mcp.body-topology');
      const topologyCache = globalThis[topologyCacheKey] ?? (globalThis[topologyCacheKey] = new WeakMap());
      const readTopology = (item, bodyType) => {
        const isBrepShell = bodyType === 'Solid' || bodyType === 'Sheet';
        const isWire = bodyType === 'Wire';
        let box = null;
        let boundsMethod = 'native-box';
        if (isWire) {
          try { box = item.model.FindBox(); } catch {}
        } else {
          const measured = readBodyBounds(item.model, bodyType);
          box = measured.box; boundsMethod = measured.method;
        }
        // Wire B-curve segments have their own segmentEntityId API. Some
        // Plasticity rebuild results expose transient high-edge views that are
        // not shell B-Rep topology and can make getBoundingBox throw
        // PK_ERROR_not_an_entity. Only Solid/Sheet topology belongs here.
        const faceViews = isBrepShell ? item.view?.high?.faces : null;
        const edgeViews = isBrepShell ? item.view?.high?.edges : null;
        const faceIdByEntity = new Map();
        const edgeIdByEntity = new Map();
        for (let index = 0; index < (faceViews?.versionIds?.length ?? 0); index += 1) {
          const view = faceViews.get(index);
          if (view) faceIdByEntity.set(view.entityId, String(faceViews.versionIds[index]));
        }
        for (let index = 0; index < (edgeViews?.versionIds?.length ?? 0); index += 1) {
          const view = edgeViews.get(index);
          if (view) edgeIdByEntity.set(view.entityId, String(edgeViews.versionIds[index]));
        }
        const modelFaces = isBrepShell ? item.model?.GetFaces?.() : null;
        const faces = [];
        for (let index = 0; index < (modelFaces?.Size?.() ?? 0); index += 1) {
          const face = modelFaces.Get(index);
          const id = faceIdByEntity.get(face.Id());
          if (!id) continue;
          const midpoint = face.FindMidpoint();
          const surface = face.GetSurface();
          if (!faceViews) continue;
          const viewIndex = faceViews.versionIds.indexOf(id);
          const faceView = viewIndex >= 0 ? faceViews.get(viewIndex) : null;
          if (!faceView) continue;
          const faceBox = faceView.getBoundingBox();
          const faceEdges = face.GetEdges();
          const adjacentEdgeIds = [];
          for (let edgeIndex = 0; edgeIndex < faceEdges.Size(); edgeIndex += 1) {
            const adjacentId = edgeIdByEntity.get(faceEdges.Get(edgeIndex).Id());
            if (adjacentId) adjacentEdgeIds.push(adjacentId);
          }
          const radius = face.GetRadius();
          const blendRadius = face.GetBlendRadius();
          const surfaceType = surface.surface?.constructor?.name ?? 'Unknown';
          let axisOriginMm = null;
          let axisDirection = null;
          let coneBasisRadiusMm = null;
          let coneSemiAngleRad = null;
          if (surfaceType === 'Cylinder' || surfaceType === 'Cone') {
            const info = surface.surface.GetInfo?.();
            const basis = info?.basis;
            if (basis?.Location && basis?.Axis) {
              axisOriginMm = vector(basis.Location);
              axisDirection = direction(basis.Axis);
            }
            if (surfaceType === 'Cone' && Number.isFinite(info?.semiAngle)) {
              coneSemiAngleRad = info.semiAngle;
            }
            if (surfaceType === 'Cone' && Number.isFinite(info?.radius) && info.radius > 0) {
              coneBasisRadiusMm = mm(info.radius);
            }
          }
          faces.push({
            id,
            surfaceType,
            planar: face.IsPlanar(),
            centerMm: vector(midpoint.position),
            normal: direction(midpoint.normal),
            radiusMm: Number.isFinite(radius) && radius > 0 ? mm(radius) : null,
            blendRadiusMm: Number.isFinite(blendRadius) && blendRadius >= 0 ? mm(blendRadius) : null,
            axisOriginMm,
            axisDirection,
            ...(coneBasisRadiusMm === null ? {} : { coneBasisRadiusMm }),
            ...(coneSemiAngleRad === null ? {} : { coneSemiAngleRad }),
            boundsMm: { min: vector(faceBox.min), max: vector(faceBox.max) },
            edgeIds: adjacentEdgeIds,
          });
        }
        const modelEdges = isBrepShell ? item.model?.GetEdges?.() : null;
        const edges = [];
        const verticesById = new Map();
        for (let index = 0; index < (modelEdges?.Size?.() ?? 0); index += 1) {
          const edge = modelEdges.Get(index);
          const id = edgeIdByEntity.get(edge.Id());
          if (!id) continue;
          const midpoint = edge.GetPointAndTangent(0.5);
          const length = edge.FindLength();
          const curve = edge.GetCurve();
          const nativeCurve = curve?.curve ?? curve;
          let circleGeometry = null;
          if (edge.IsCircle()) {
            const info = nativeCurve?.GetInfo?.();
            const basis = info?.basis;
            const location = basis?.Location;
            const axis = basis?.Axis;
            const reference = basis?.Ref;
            if (location && axis && reference && Number.isFinite(info?.radius) && info.radius > 0) {
              const start = edge.GetPointAndTangent(0).position;
              const end = edge.GetPointAndTangent(1).position;
              circleGeometry = {
                centerMm: vector(location),
                radiusMm: mm(info.radius),
                normal: direction(axis),
                reference: direction(reference),
                startMm: vector(start),
                midpointMm: vector(midpoint.position),
                endMm: vector(end),
              };
            }
          }
          if (!edgeViews) continue;
          const viewIndex = edgeViews.versionIds.indexOf(id);
          const edgeView = viewIndex >= 0 ? edgeViews.get(viewIndex) : null;
          if (!edgeView) continue;
          const edgeBox = edgeView.getBoundingBox();
          const adjacentFaces = edge.GetFaces();
          const adjacentFaceIds = [];
          for (let faceIndex = 0; faceIndex < adjacentFaces.Size(); faceIndex += 1) {
            const adjacentId = faceIdByEntity.get(adjacentFaces.Get(faceIndex).Id());
            if (adjacentId) adjacentFaceIds.push(adjacentId);
          }
          const vertices = edge.GetVertices();
          for (const vertex of [vertices.left, vertices.right]) {
            const vertexId = vertex?.Id?.();
            if (!Number.isInteger(vertexId) || verticesById.has(vertexId)) continue;
            const vertexEdges = vertex.GetEdges?.();
            const adjacentVertexEdgeIds = [];
            for (const collection of vertexEdges?.in && vertexEdges?.out ? [vertexEdges.in, vertexEdges.out] : [vertexEdges]) {
              for (let edgeIndex = 0; edgeIndex < (collection?.Size?.() ?? 0); edgeIndex += 1) {
                const adjacentId = edgeIdByEntity.get(collection.Get(edgeIndex).Id());
                if (adjacentId && !adjacentVertexEdgeIds.includes(adjacentId)) adjacentVertexEdgeIds.push(adjacentId);
              }
            }
            const vertexFaces = vertex.GetFaces?.();
            const adjacentVertexFaceIds = [];
            for (let faceIndex = 0; faceIndex < (vertexFaces?.Size?.() ?? 0); faceIndex += 1) {
              const adjacentId = faceIdByEntity.get(vertexFaces.Get(faceIndex).Id());
              if (adjacentId) adjacentVertexFaceIds.push(adjacentId);
            }
            verticesById.set(vertexId, {
              id: vertexId,
              positionMm: vector(vertex.GetPoint()),
              edgeIds: adjacentVertexEdgeIds.sort(),
              faceIds: adjacentVertexFaceIds.sort(),
            });
          }
          edges.push({
            id,
            curveType: curve.curve?.constructor?.name ?? 'Unknown',
            line: edge.IsLine(),
            circle: edge.IsCircle(),
            lengthMm: mm(length.length),
            centerMm: vector(midpoint.position),
            tangent: direction(midpoint.tangent),
            boundsMm: { min: vector(edgeBox.min), max: vector(edgeBox.max) },
            faceIds: adjacentFaceIds,
            vertexIds: [vertices.left?.Id?.(), vertices.right?.Id?.()].filter(Number.isInteger),
            ...(circleGeometry === null ? {} : { circleGeometry }),
          });
        }
        const faceIds = Array.from(faceViews?.versionIds ?? []).map(String);
        const edgeIds = Array.from(edgeViews?.versionIds ?? []).map(String);
        return {
          boundsMm: box ? { min: vector(box.min), max: vector(box.max) } : null,
          boundsMethod,
          faceIds,
          edgeIds,
          faces,
          edges,
          vertices: Array.from(verticesById.values()).sort((left, right) => left.id - right.id),
        };
      };
      const bodies = [...nativeApi.geo.geometryModel].map(([versionId, item]) => {
        const bodyType = item.view?.constructor?.name ?? 'Unknown';
        const view = item.view !== null && typeof item.view === 'object' ? item.view : null;
        const cached = view ? topologyCache.get(view) : undefined;
        let topology = cached?.format === topologyFormat && cached.versionId === versionId ? cached.topology : null;
        if (!topology) {
          topology = readTopology(item, bodyType);
          if (view) topologyCache.set(view, { format: topologyFormat, versionId, topology });
        }
        const key = nativeApi.db.nodes?.item2key?.(item.view);
        const name = key === undefined ? null : (nativeApi.db.nodes?.getName?.(key) ?? null);
        const materialId = key === undefined ? 0 : (nativeApi.db.nodes?.getMaterialId?.(key) ?? 0);
        return {
          id: nativeApi.db.lookupStableId(versionId),
          versionId,
          type: bodyType,
          name,
          materialId,
          visible: key === undefined ? true : Boolean(nativeApi.db.nodes?.isVisible?.(key)),
          hidden: key === undefined ? false : Boolean(nativeApi.db.nodes?.isHidden?.(key)),
          locked: key === undefined ? false : Boolean(nativeApi.db.nodes?.isLocked?.(key)),
          ...topology,
        };
      }).filter(item => Number.isInteger(item.id));
      const materials = this.materials.list().map(entry => {
        // 26.1 returns [id, info] pairs; 26.2 returns material-info objects.
        const [id, info] = Array.isArray(entry) ? entry : [entry?.id, entry];
        if ((typeof id !== 'number' && typeof id !== 'string') ||
            (typeof id === 'string' && !id.trim()) || !Number.isInteger(Number(id)) ||
            !info || typeof info !== 'object') {
          throw new Error('Unsupported native appearance material entry');
        }
        const material = this.materials.get(id);
        return {
          id: Number(id),
          name: String(info.name ?? ''),
          colorHex: typeof material.color?.getHexString === 'function' ? '#' + material.color.getHexString() : null,
          roughness: Number.isFinite(material.roughness) ? Number(material.roughness) : null,
          metalness: Number.isFinite(material.metalness) ? Number(material.metalness) : null,
          opacity: Number.isFinite(material.opacity) ? Number(material.opacity) : null,
        };
      }).filter(material => Number.isInteger(material.id)).sort((left, right) => left.id - right.id);
      const measurementTarget = target => {
        if (!target) return null;
        let bodyId = null;
        let topologyType = null;
        let topologyRefId = null;
        let positionMm = null;
        let radiusMm = null;
        for (const [versionId, item] of nativeApi.geo.geometryModel) {
          if (item.model?.Id?.() !== target.bodyId) continue;
          const stableId = nativeApi.db.lookupStableId(versionId);
          bodyId = Number.isInteger(stableId) ? stableId : null;
          try {
            const vertices = item.model.GetVertices?.();
            for (let index = 0; index < (vertices?.Size?.() ?? 0); index += 1) {
              const vertex = vertices.Get(index);
              if (vertex?.Id?.() !== target.topologyId) continue;
              positionMm = vector(vertex.GetPoint());
              topologyType = 'vertex';
              topologyRefId = Number(vertex.Id());
              break;
            }
          } catch {}
          if (!positionMm) try {
            const edges = item.model.GetEdges?.();
            for (let index = 0; index < (edges?.Size?.() ?? 0); index += 1) {
              const edge = edges.Get(index);
              if (edge?.Id?.() !== target.topologyId) continue;
              positionMm = vector(edge.GetPointAndTangent(0.5).position);
              topologyType = 'edge';
              const edgeViews = item.view?.high?.edges;
              const edgeViewIndex = Array.from({ length: edgeViews?.versionIds?.length ?? 0 }, (_, viewIndex) => viewIndex)
                .find(viewIndex => Number(edgeViews.get(viewIndex)?.entityId) === Number(target.topologyId));
              topologyRefId = edgeViewIndex === undefined ? null : String(edgeViews.versionIds[edgeViewIndex]);
              const circleRadius = edge.IsCircle?.() ? Number(edge.GetCurve?.()?.curve?.GetInfo?.()?.radius) : NaN;
              radiusMm = Number.isFinite(circleRadius) && circleRadius > 0 ? mm(circleRadius) : null;
              break;
            }
          } catch {}
          if (!positionMm) try {
            const faces = item.model.GetFaces?.();
            for (let index = 0; index < (faces?.Size?.() ?? 0); index += 1) {
              const face = faces.Get(index);
              if (face?.Id?.() !== target.topologyId) continue;
              positionMm = vector(face.FindMidpoint().position);
              topologyType = 'face';
              const faceViews = item.view?.high?.faces;
              const faceViewIndex = Array.from({ length: faceViews?.versionIds?.length ?? 0 }, (_, viewIndex) => viewIndex)
                .find(viewIndex => Number(faceViews.get(viewIndex)?.entityId) === Number(target.topologyId));
              topologyRefId = faceViewIndex === undefined ? null : String(faceViews.versionIds[faceViewIndex]);
              break;
            }
          } catch {}
          break;
        }
        return {
          descriptor: { bodyId, topologyId: Number(target.topologyId), landmark: Number(target.landmark), topologyType, topologyRefId, positionMm },
          radiusMm,
        };
      };
      const measurementSnapshot = this.measurements.snapshot();
      const measurements = Array.from(measurementSnapshot.repo?.measurements ?? []).map(measurement => {
        const firstTarget = measurementTarget(measurement.target1 ?? measurement.target);
        const secondTarget = measurementTarget(measurement.target2);
        const first = firstTarget?.descriptor ?? null;
        const second = secondTarget?.descriptor ?? null;
        const distanceMm = first?.positionMm && second?.positionMm
          ? Math.hypot(
            second.positionMm[0] - first.positionMm[0],
            second.positionMm[1] - first.positionMm[1],
            second.positionMm[2] - first.positionMm[2],
          )
          : null;
        const radial = measurement.constructor?.name === 'RadialMeasurement';
        const offsetMm = radial ? [] : ['x', 'y', 'z']
          .map(key => measurement.offset?.[key])
          .filter(Number.isFinite)
          .map(mm);
        return {
          id: Number(this.measurements.lookupStableId(measurement.versionId)),
          versionId: Number(measurement.versionId),
          type: String(measurement.constructor?.name ?? 'Measurement'),
          name: typeof measurement.userData?.name === 'string' ? measurement.userData.name : null,
          measurementSource: 'native-brep',
          first,
          second,
          distanceMm,
          direction: measurement.direction ? direction(measurement.direction) : null,
          normal: measurement.normal ? direction(measurement.normal) : null,
          offsetMm,
          ...(radial ? {
            radiusMm: firstTarget?.radiusMm ?? null,
            diameterMm: Number.isFinite(firstTarget?.radiusMm) ? firstTarget.radiusMm * 2 : null,
          } : {}),
        };
      }).filter(measurement => Number.isInteger(measurement.id)).sort((left, right) => left.id - right.id);
      const instanceSnapshot = nativeApi.db.empties.snapshot();
      const instanceEmpties = Array.from(instanceSnapshot.empties ?? []);
      const instanceInfos = Array.from(instanceSnapshot.infos ?? []);
      const referenceMeshes = instanceEmpties.map((empty, index) => {
        const info = instanceInfos[index];
        if (!empty || info?.tag !== 'Object') return null;
        const stable = nativeApi.db.lookupEmptyById(Number(empty.versionId));
        if (!nativeApi.isReferenceMesh(stable)) return null;
        const sourcePath = String(info.path ?? '');
        const lowerPath = sourcePath.toLowerCase();
        const sourceFormat = lowerPath.endsWith('.stl') ? 'stl' : lowerPath.endsWith('.obj') ? 'obj' : lowerPath.endsWith('.3mf') ? '3mf' : 'unknown';
        const localBox = stable.boundingBox?.clone?.();
        const worldBox = localBox?.applyMatrix4?.(stable.matrixWorld);
        const position = new Vector();
        const rotation = new Quaternion();
        const scale = new Vector();
        stable.matrixWorld.decompose(position, rotation, scale);
        let vertexEntries = 0;
        let triangles = 0;
        stable.traverse?.(node => {
          const geometry = node?.geometry;
          const positions = geometry?.attributes?.position;
          if (!positions || !Number.isFinite(positions.count)) return;
          vertexEntries += Number(positions.count);
          const indexCount = Number(geometry.index?.count);
          triangles += Number.isFinite(indexCount) ? indexCount / 3 : Number(positions.count) / 3;
        });
        const key = nativeApi.db.nodes?.item2key?.(stable);
        const pathName = sourcePath.split(/[\\/]/).pop() || null;
        return {
          id: Number(stable.versionId),
          type: 'ReferenceMesh',
          name: key === undefined ? pathName : (nativeApi.db.nodes?.getName?.(key) ?? pathName),
          sourcePath,
          sourceFormat,
          measurementSource: 'reference-mesh',
          boundsMm: worldBox ? { min: vector(worldBox.min), max: vector(worldBox.max) } : null,
          translationMm: vector(position),
          rotationQuaternion: [rotation.x, rotation.y, rotation.z, rotation.w],
          sceneScaleToMeters: direction(scale),
          vertexEntries,
          triangles,
          visible: key === undefined ? Boolean(stable.visible) : Boolean(nativeApi.db.nodes?.isVisible?.(key)),
          hidden: key === undefined ? !stable.visible : Boolean(nativeApi.db.nodes?.isHidden?.(key)),
          locked: key === undefined ? false : Boolean(nativeApi.db.nodes?.isLocked?.(key)),
        };
      }).filter(mesh => mesh && Number.isInteger(mesh.id)).sort((left, right) => left.id - right.id);
      const instances = instanceEmpties.map((empty, index) => {
        const info = instanceInfos[index];
        if (!empty || info?.tag !== 'Instance') return null;
        const targetKey = Number(info.targetKey ?? empty.targetKey);
        const sourceBodyIds = [...nativeApi.geo.geometryModel]
          .filter(([, item]) => nativeApi.db.nodes?.item2key?.(item.view) === targetKey)
          .map(([versionId]) => Number(nativeApi.db.lookupStableId(versionId)))
          .filter(Number.isInteger)
          .sort((left, right) => left - right);
        const sourceBodyName = sourceBodyIds
          .map(id => bodies.find(body => body.id === id)?.name)
          .find(name => typeof name === 'string' && name.length > 0) ?? null;
        const position = new Vector();
        const rotation = new Quaternion();
        const scale = new Vector();
        empty.matrixWorld.decompose(position, rotation, scale);
        const matrixWorldMm = Array.from(empty.matrixWorld.elements, Number);
        matrixWorldMm[12] = mm(matrixWorldMm[12]);
        matrixWorldMm[13] = mm(matrixWorldMm[13]);
        matrixWorldMm[14] = mm(matrixWorldMm[14]);
        return {
          id: Number(empty.versionId),
          type: 'Instance',
          targetKey,
          targetName: nativeApi.db.nodes?.getName?.(targetKey) || sourceBodyName,
          sourceBodyIds,
          translationMm: vector(position),
          rotationQuaternion: [rotation.x, rotation.y, rotation.z, rotation.w],
          scale: direction(scale),
          matrixWorldMm,
          visible: Boolean(nativeApi.db.nodes?.isVisible?.(nativeApi.db.nodes.item2key(empty))),
          hidden: Boolean(nativeApi.db.nodes?.isHidden?.(nativeApi.db.nodes.item2key(empty))),
          locked: Boolean(nativeApi.db.nodes?.isLocked?.(nativeApi.db.nodes.item2key(empty))),
        };
      }).filter(instance => instance && Number.isInteger(instance.id)).sort((left, right) => left.id - right.id);
      const bodyIdByNodeKey = new Map();
      for (const [versionId, item] of nativeApi.geo.geometryModel) {
        const stableId = Number(nativeApi.db.lookupStableId(versionId));
        if (!Number.isInteger(stableId)) continue;
        bodyIdByNodeKey.set(Number(nativeApi.db.nodes.item2key(item.view)), stableId);
      }
      const instanceIdByNodeKey = new Map();
      for (const empty of instanceEmpties) {
        if (!empty || empty.constructor?.name !== 'InstanceEmpty') continue;
        instanceIdByNodeKey.set(Number(nativeApi.db.nodes.item2key(empty)), Number(empty.versionId));
      }
      const referenceMeshIdByNodeKey = new Map();
      for (const empty of instanceEmpties) {
        if (!empty) continue;
        const stable = nativeApi.db.lookupEmptyById(Number(empty.versionId));
        if (!nativeApi.isReferenceMesh(stable)) continue;
        referenceMeshIdByNodeKey.set(Number(nativeApi.db.nodes.item2key(stable)), Number(stable.versionId));
      }
      const groupSnapshot = nativeApi.db.groups.snapshot();
      const groupIds = Array.from(groupSnapshot.groupIds ?? [], Number);
      const groupChildren = Array.from(groupSnapshot.children ?? [], children => Array.from(children ?? [], Number));
      const groupIdByNodeKey = new Map();
      for (const id of groupIds) {
        const group = nativeApi.db.groups.lookupById(id);
        if (group) groupIdByNodeKey.set(Number(nativeApi.db.nodes.item2key(group)), id);
      }
      const groups = groupIds.map((id, index) => {
        const group = nativeApi.db.groups.lookupById(id);
        if (!group) return null;
        const nodeKey = Number(nativeApi.db.nodes.item2key(group));
        const childKeys = groupChildren[index] ?? [];
        const childGroupIds = childKeys.map(key => groupIdByNodeKey.get(key)).filter(Number.isInteger).sort((left, right) => left - right);
        const bodyIds = childKeys.map(key => bodyIdByNodeKey.get(key)).filter(Number.isInteger).sort((left, right) => left - right);
        const instanceIds = childKeys.map(key => instanceIdByNodeKey.get(key)).filter(Number.isInteger).sort((left, right) => left - right);
        const referenceMeshIds = childKeys.map(key => referenceMeshIdByNodeKey.get(key)).filter(Number.isInteger).sort((left, right) => left - right);
        const knownKeys = new Set([
          ...childGroupIds.map(childId => Number(nativeApi.db.nodes.item2key(nativeApi.db.groups.lookupById(childId)))),
          ...childKeys.filter(key => bodyIdByNodeKey.has(key) || instanceIdByNodeKey.has(key) || referenceMeshIdByNodeKey.has(key)),
        ]);
        return {
          id,
          name: nativeApi.db.nodes.getName(nodeKey) ?? null,
          parentId: id === 0 ? null : Number(nativeApi.db.groups.getParentId(nodeKey)),
          childGroupIds,
          bodyIds,
          instanceIds,
          referenceMeshIds,
          otherNodeKeys: childKeys.filter(key => !knownKeys.has(key)).sort((left, right) => left - right),
          visible: Boolean(nativeApi.db.nodes.isVisible(nodeKey)),
          hidden: Boolean(nativeApi.db.nodes.isHidden(nodeKey)),
          locked: Boolean(nativeApi.db.nodes.isLocked(nodeKey)),
        };
      }).filter(group => group && Number.isInteger(group.id)).sort((left, right) => left.id - right.id);
      const activeGroupId = Number(groupSnapshot.currentGroupId ?? 0);
      const wireIdsBySketch = new Map();
      for (const [versionId, item] of nativeApi.geo.geometryModel) {
        if (item.view?.constructor?.name !== 'Wire') continue;
        const stableId = nativeApi.db.lookupStableId(versionId);
        if (!Number.isInteger(stableId)) continue;
        let basis;
        try { basis = this.curves.lookup(item.view); } catch { continue; }
        const sketchEntry = Array.from(this.curves.read.sketch2basis ?? [])
          .find(([, candidateBasis]) => candidateBasis === basis);
        const sketchId = Number(sketchEntry?.[0]);
        if (!Number.isInteger(sketchId)) continue;
        const ids = wireIdsBySketch.get(sketchId) ?? [];
        ids.push(stableId);
        wireIdsBySketch.set(sketchId, ids);
      }
      const regions = [];
      for (const [versionId, item] of nativeApi.geo.geometryModel) {
        if (!nativeApi.geo.automatics.has(versionId) || item.view?.constructor?.name !== 'SketchIsland') continue;
        let sketchId;
        try { sketchId = Number(this.sketches.getSketchId(item.view)); } catch { continue; }
        if (!Number.isInteger(sketchId)) continue;
        for (let index = 0; index < (item.view.regions?.length ?? 0); index += 1) {
          const region = item.view.regions.get(index);
          if (!region) continue;
          const box = region.getBoundingBox();
          regions.push({
            id: String(region.versionId),
            entityId: Number(region.entityId),
            islandVersionId: versionId,
            sketchId,
            sketchWireIds: [...(wireIdsBySketch.get(sketchId) ?? [])].sort((left, right) => left - right),
            measurementSource: 'render-mesh',
            displayBoundsMm: { min: vector(box.min), max: vector(box.max) },
          });
        }
      }
      regions.sort((left, right) => left.id.localeCompare(right.id));
      const viewports = Array.from(this.viewports ?? []);
      const sectionsByVersion = new Map();
      for (const viewport of viewports) {
        for (const section of viewport.sections ?? []) {
          if (Number.isInteger(Number(section?.versionId))) sectionsByVersion.set(Number(section.versionId), section);
        }
      }
      const sectionAnalyses = Array.from(sectionsByVersion, ([id, section]) => ({
        id,
        versionId: id,
        name: typeof section.name === 'string' && section.name.length > 0 ? section.name : null,
        originMm: vector(section.position),
        normal: direction(section.plane?.normal).map(value => -value),
        visible: Boolean(section.visible),
        registeredViewportCount: viewports.filter(viewport => viewport.sections?.includes(section)).length,
      })).sort((left, right) => left.id - right.id);
      const documentToken = String(this.document?.uuid ?? this.document?.filename ?? 'untitled');
      const dbVersion = Number.isFinite(nativeApi.db?.version) ? nativeApi.db.version : null;
      const undoDepth = this.history?.undoStack?.length ?? 0;
      const redoDepth = this.history?.redoStack?.length ?? 0;
      const bodyToken = 'bodies:v' + topologyFormat + ':' + token(bodies.map(x => [x.id, x.versionId, x.materialId, x.visible, x.hidden, x.locked, x.boundsMethod].join(':')).join(','));
      const materialToken = 'materials:' + token(JSON.stringify(materials));
      const measurementToken = 'measurements:' + token(JSON.stringify(measurements));
      const instanceToken = 'instances:' + token(JSON.stringify(instances));
      const referenceMeshToken = 'reference-meshes:' + token(JSON.stringify(referenceMeshes));
      const sectionToken = 'sections:' + token(JSON.stringify(sectionAnalyses));
      const groupToken = 'groups:' + token(JSON.stringify([activeGroupId, groups]));
      const revision = [documentToken, dbVersion, undoDepth, redoDepth, bodyToken, planeStateToken, materialToken, measurementToken, instanceToken, referenceMeshToken, sectionToken, groupToken].join('|');
      return {
        documentToken,
        revision,
        dbVersion,
        undoDepth,
        redoDepth,
        materials,
        measurements,
        sectionAnalyses,
        instances,
        referenceMeshes,
        activeGroupId,
        groups,
        construction: { planes, activePlaneId, planeStateToken, viewStateToken },
        regions,
        bodies,
      };
    }`, ["ConstructionPlaneDatabase", "Vector3", "Quaternion", "pk_default"], [], timeoutMs);
    return { targetId: this.target.id, title: this.target.title, ...result };
  }
  close() {
    this.client.close();
  }
  async cdp(method, params) {
    return await this.enqueue(() => this.client.send(method, params));
  }
  async captureScreenshot() {
    return await this.enqueue(() => this.client.captureScreenshot());
  }
  async enqueue(operation) {
    const prior = this.operationTail;
    let release;
    this.operationTail = new Promise((resolve2) => {
      release = resolve2;
    });
    await prior;
    try {
      return await operation();
    } finally {
      release?.();
    }
  }
  async refreshNativeReferences() {
    const handler = await this.client.send("Runtime.evaluate", {
      expression: "document.querySelector('command-log')?.handleCommandStarted",
      returnByValue: false
    });
    const handlerId = requireObjectId(handler.result, "Plasticity command log handler");
    const handlerProperties = await getProperties(this.client, handlerId);
    if (!handlerProperties.internalProperties?.some((property) => property.name === "[[Scopes]]" && property.value?.objectId)) {
      const discovered = await discoverStoreBindings(this.client);
      const previous2 = [this.editorId, ...this.bindings.values()].filter(Boolean);
      this.editorId = discovered.editorId;
      this.bindings.clear();
      for (const [name, id] of discovered.bindings) this.bindings.set(name, id);
      await this.releaseObjects([handlerId, ...objectIds(handlerProperties.result), ...objectIds(handlerProperties.internalProperties ?? []), ...previous2], /* @__PURE__ */ new Set([this.editorId, ...this.bindings.values()]));
      return;
    }
    const scopesId = requireObjectId(handlerProperties.internalProperties?.find((property) => property.name === "[[Scopes]]")?.value, "Plasticity command scopes");
    const scopes = await getProperties(this.client, scopesId);
    const scopeIds = scopes.result.filter((property) => /^\d+$/.test(property.name)).map((property) => property.value?.objectId).filter((value) => typeof value === "string");
    if (scopeIds.length < 2) throw new Error("Plasticity native command scopes were not found");
    const closure = await getProperties(this.client, scopeIds[0]);
    const editorId = requireObjectId(
      closure.result.find((property) => property.name === "editor")?.value,
      "Plasticity editor"
    );
    const nativeScope = await getProperties(this.client, scopeIds[1]);
    const bindings = /* @__PURE__ */ new Map();
    for (const property of nativeScope.result) {
      if (property.value?.objectId) bindings.set(property.name, property.value.objectId);
    }
    const retained = /* @__PURE__ */ new Set([editorId, ...bindings.values()]);
    const previous = new Set([this.editorId, ...this.bindings.values()].filter(Boolean));
    this.editorId = editorId;
    this.bindings.clear();
    for (const [name, objectId2] of bindings) this.bindings.set(name, objectId2);
    const temporary = [
      handlerId,
      scopesId,
      ...objectIds(handlerProperties.result),
      ...objectIds(handlerProperties.internalProperties ?? []),
      ...objectIds(scopes.result),
      ...objectIds(closure.result),
      ...objectIds(nativeScope.result)
    ];
    await this.releaseObjects([...previous, ...temporary], retained);
  }
  async releaseObjects(objectIds2, retained) {
    await Promise.all([...new Set(objectIds2)].filter((id) => id && !retained.has(id)).map(async (objectId2) => {
      await this.client.send("Runtime.releaseObject", { objectId: objectId2 }).catch(() => void 0);
    }));
  }
  async call(functionDeclaration, bindingNames, values, timeoutMs) {
    const args = [];
    for (const name of bindingNames) {
      const objectId2 = this.bindings.get(name);
      if (!objectId2) throw new Error(`Plasticity native binding is unavailable: ${name}`);
      args.push({ objectId: objectId2 });
    }
    for (const value of values) args.push({ value });
    const response = await this.client.send("Runtime.callFunctionOn", {
      objectId: this.editorId,
      functionDeclaration,
      arguments: args,
      awaitPromise: true,
      returnByValue: true,
      userGesture: true
    }, timeoutMs);
    if (response.exceptionDetails) {
      const detail = response.exceptionDetails.exception?.description ?? response.exceptionDetails.text ?? "unknown renderer error";
      throw new Error(`Plasticity command failed: ${detail}`);
    }
    return response.result?.value;
  }
};
async function getProperties(client, objectId2) {
  return await client.send("Runtime.getProperties", {
    objectId: objectId2,
    ownProperties: true,
    accessorPropertiesOnly: false
  });
}
function requireObjectId(value, description) {
  if (!value?.objectId) throw new Error(`${description} is unavailable`);
  return value.objectId;
}
function objectIds(properties) {
  return properties.flatMap((property) => property.value?.objectId ? [property.value.objectId] : []);
}

// work/adapter/src/plasticity/units.ts
function millimetersToMeters(value) {
  assertFinite(value);
  return value / 1e3;
}
function degreesToRadians(value) {
  assertFinite(value);
  return value * Math.PI / 180;
}
function assertFinite(value) {
  if (!Number.isFinite(value)) throw new Error("Value must be finite");
}

// work/adapter/src/plasticity/construction.ts
var GEOMETRY_EPSILON = 1e-9;
var STANDARD_NATIVE_IDS = /* @__PURE__ */ new Set(["top", "bottom", "left", "right", "front", "back"]);
var REQUIRED_PLANE_BINDINGS = ["SaveConstructionPlaneCommand", "RemovePlaneCommand", "ConstructionPlaneSnap", "Vector3"];
var ConstructionGeometry = class {
  runtime;
  constructor(runtime) {
    this.runtime = runtime;
  }
  capabilities() {
    const available = new Set(this.runtime.getCapabilities());
    const missingPlanes = REQUIRED_PLANE_BINDINGS.filter((binding5) => !available.has(binding5));
    const activeAvailable = available.has("ConstructionPlaneDatabase");
    return {
      constructionPlanes: {
        available: missingPlanes.length === 0,
        reason: missingPlanes.length === 0 ? null : `Missing native bindings: ${missingPlanes.join(", ")}`
      },
      activeWorkplane: {
        available: activeAvailable,
        reason: activeAvailable ? null : "Plasticity active workplane control is unavailable in 26.1.3"
      }
    };
  }
  async createPlane(frame, name, revision) {
    const capability = this.capabilities().constructionPlanes;
    if (!capability.available) throw new Error(capability.reason);
    await this.requireForeground();
    const before = await this.requireRevision(revision);
    const normalized = frameFromOriginNormalX(frame.originMm, frame.normal, frame.xDirection);
    const beforeIds = savedNativeIds(before);
    await this.runtime.mutate(`async function (SaveCommand, ConstructionPlane, Vector, args) {
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const plane = new ConstructionPlane(
        new Vector(...args.normal),
        new Vector(...args.point),
        new Vector(...args.xDirection),
      );
      const editor = this;
      let failure;
      const command = new SaveCommand(this, plane);
      command.remember = false;
      command.execute = async function () {
        editor.planes.begin();
        try {
          const saved = editor.planes.add(plane);
          if (args.name) {
            plane.name = args.name;
            if (saved && typeof saved === 'object') saved.name = args.name;
          }
          editor.planes.commit();
          return saved;
        } catch (error) {
          failure = error;
          try { editor.planes.rollback(); } catch {}
          throw error;
        }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["SaveConstructionPlaneCommand", "ConstructionPlaneSnap", "Vector3"], [{
      name: name ?? null,
      point: normalized.originMm.map(millimetersToMeters),
      normal: normalized.normal,
      xDirection: normalized.xDirection
    }]);
    try {
      const state = await this.runtime.getState();
      if (state.documentToken !== before.documentToken) {
        throw new Error(`Plasticity document changed during construction plane creation: ${before.documentToken} -> ${state.documentToken}`);
      }
      const afterIds = savedNativeIds(state);
      const added = [...afterIds].filter((id) => !beforeIds.has(id));
      if (added.length !== 1) {
        throw new Error(`Native plane read-back was not unique: before=${JSON.stringify([...beforeIds])}, after=${JSON.stringify([...afterIds])}`);
      }
      const plane = state.construction.planes.find(
        (candidate) => candidate.source === "saved" && candidate.nativeId === added[0]
      );
      if (!plane) {
        throw new Error(`Native plane read-back failed: before=${JSON.stringify([...beforeIds])}, after=${JSON.stringify([...afterIds])}`);
      }
      assertFrameClose(plane, normalized);
      return { plane, state };
    } catch (error) {
      this.runtime.markUncertain();
      throw uncertainVerificationError("construction plane creation", error);
    }
  }
  async removePlane(nativeId, revision) {
    if (STANDARD_NATIVE_IDS.has(nativeId.toLowerCase())) throw new Error("Standard construction planes cannot be removed");
    const capability = this.capabilities().constructionPlanes;
    if (!capability.available) throw new Error(capability.reason);
    await this.requireForeground();
    const before = await this.requireRevision(revision);
    const matches = before.construction.planes.filter(
      (plane) => plane.source === "saved" && plane.nativeId === nativeId
    );
    if (matches.length !== 1) throw new Error(`Unknown or ambiguous saved construction plane ID: ${nativeId}`);
    await this.runtime.mutate(`async function (RemoveCommand, args) {
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const snapshot = this.planes.snapshot();
      const idEntries = snapshot.ids instanceof Map ? Array.from(snapshot.ids) : Object.entries(snapshot.ids ?? {});
      const idEntry = idEntries.find(([, nativeId]) => String(nativeId) === args.nativeId);
      const index = idEntry ? Number(idEntry[0]) : undefined;
      const plane = snapshot.planes?.[index];
      if (!plane) throw new Error('Unknown saved construction plane ID: ' + args.nativeId);
      const editor = this;
      let failure;
      const command = new RemoveCommand(this);
      command.remember = false;
      command.execute = async function () {
        editor.planes.begin();
        try {
          const removed = editor.planes.remove(plane);
          editor.planes.commit();
          return removed;
        } catch (error) {
          failure = error;
          try { editor.planes.rollback(); } catch {}
          throw error;
        }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["RemovePlaneCommand"], [{ nativeId }]);
    try {
      const state = await this.runtime.getState();
      if (state.documentToken !== before.documentToken) {
        throw new Error(`Plasticity document changed during construction plane removal: ${before.documentToken} -> ${state.documentToken}`);
      }
      if (state.construction.planes.some((plane) => plane.source === "saved" && plane.nativeId === nativeId)) {
        throw new Error(`Plasticity did not remove saved construction plane: ${nativeId}`);
      }
      return state;
    } catch (error) {
      this.runtime.markUncertain();
      throw uncertainVerificationError("construction plane removal", error);
    }
  }
  async setWorkplane(plane) {
    const capability = this.capabilities().activeWorkplane;
    if (!capability.available) throw new Error(capability.reason);
    await this.requireForeground();
    const current = await this.runtime.getState();
    const observed = current.construction.planes.find(
      (candidate) => candidate.source === plane.source && (plane.source === "standard" ? candidate.id === plane.id : candidate.nativeId === plane.nativeId)
    );
    if (!observed) throw new Error(`Construction plane is not present in the current document: ${plane.id}`);
    assertFrameClose(observed, plane);
    await this.runtime.mutate(`function (Database, args) {
      const viewport = Array.from(this.viewports)[0];
      if (!viewport) throw new Error('Plasticity viewport is unavailable');
      let selected;
      if (args.source === 'standard') {
        selected = Database[args.nativeId];
      } else {
        const snapshot = this.planes.snapshot();
        const idEntries = snapshot.ids instanceof Map ? Array.from(snapshot.ids) : Object.entries(snapshot.ids ?? {});
        const idEntry = idEntries.find(([, nativeId]) => String(nativeId) === args.nativeId);
        const index = idEntry ? Number(idEntry[0]) : undefined;
        selected = snapshot.planes?.[index];
      }
      if (!selected) throw new Error('Construction plane is unavailable: ' + args.nativeId);
      viewport.constructionPlane = selected;
      if (viewport.constructionPlane !== selected) throw new Error('Plasticity did not activate the requested construction plane');
      viewport.setNeedsRender();
    }`, ["ConstructionPlaneDatabase"], [{ id: observed.id, nativeId: observed.nativeId, source: observed.source }]);
    try {
      return await this.runtime.getState();
    } catch (error) {
      this.runtime.markUncertain();
      throw uncertainVerificationError("active workplane change", error);
    }
  }
  async requireRevision(expected) {
    const current = await this.runtime.getState();
    if (current.revision !== expected) {
      throw new Error(`Stale reference: expected revision ${expected}, current revision is ${current.revision}`);
    }
    return current;
  }
  async requireForeground() {
    const focused = await this.runtime.read(`function () { return document.hasFocus(); }`);
    if (!focused) {
      throw new Error("The selected Plasticity window must be in the foreground before a native construction operation");
    }
  }
};
function uncertainVerificationError(operation, error) {
  const message = error instanceof Error ? error.message : String(error);
  return new Error(`${operation} outcome is uncertain because native read-back failed: ${message}`);
}
function dot(left, right) {
  return left[0] * right[0] + left[1] * right[1] + left[2] * right[2];
}
function cross(left, right) {
  return canonicalVector([
    left[1] * right[2] - left[2] * right[1],
    left[2] * right[0] - left[0] * right[2],
    left[0] * right[1] - left[1] * right[0]
  ]);
}
function add(left, right) {
  return canonicalVector([left[0] + right[0], left[1] + right[1], left[2] + right[2]]);
}
function subtract(left, right) {
  return canonicalVector([left[0] - right[0], left[1] - right[1], left[2] - right[2]]);
}
function scale(value, factor) {
  assertFiniteNumber(factor, "Scale factor");
  return canonicalVector([value[0] * factor, value[1] * factor, value[2] * factor]);
}
function distance(left, right) {
  return magnitude(subtract(left, right));
}
function normalize(value, label = "Direction") {
  assertFiniteVector(value, label);
  const length = magnitude(value);
  if (length <= GEOMETRY_EPSILON) throw new Error(`${label} is zero or too short`);
  return canonicalVector([value[0] / length, value[1] / length, value[2] / length]);
}
function frameFromOriginNormalX(originMm, normal, xDirection) {
  assertFiniteVector(originMm, "Plane origin");
  const unitNormal = normalize(normal, "Plane normal");
  assertFiniteVector(xDirection, "Plane x direction");
  const projectedX = subtract(xDirection, scale(unitNormal, dot(xDirection, unitNormal)));
  if (magnitude(projectedX) <= GEOMETRY_EPSILON) {
    throw new Error("Plane x direction is parallel to the plane normal");
  }
  const unitX = normalize(projectedX, "Plane x direction");
  const unitY = normalize(cross(unitNormal, unitX), "Plane y direction");
  return {
    originMm: canonicalVector(originMm),
    normal: unitNormal,
    xDirection: unitX,
    yDirection: unitY
  };
}
function frameFromThreePoints(first, second, third) {
  assertFiniteVector(first, "First plane point");
  assertFiniteVector(second, "Second plane point");
  assertFiniteVector(third, "Third plane point");
  const firstToSecond = subtract(second, first);
  const firstToThird = subtract(third, first);
  if (magnitude(firstToSecond) <= GEOMETRY_EPSILON || magnitude(firstToThird) <= GEOMETRY_EPSILON) {
    throw new Error("Construction plane points are coincident");
  }
  const normal = cross(firstToSecond, firstToThird);
  if (magnitude(normal) <= GEOMETRY_EPSILON) throw new Error("Construction plane points are collinear");
  return frameFromOriginNormalX(first, normal, firstToSecond);
}
function offsetFrame(frame, offsetMm) {
  assertFiniteNumber(offsetMm, "Plane offset");
  return {
    ...frame,
    originMm: add(frame.originMm, scale(frame.normal, offsetMm))
  };
}
function rotateFrameAboutAxis(frame, axis, angleDegrees) {
  assertFiniteNumber(angleDegrees, "Rotation angle");
  const unitAxis = normalize(axis.direction, "Rotation axis direction");
  const originPlaneDistance = Math.abs(dot(subtract(axis.originMm, frame.originMm), frame.normal));
  const directionPlaneDistance = Math.abs(dot(unitAxis, frame.normal));
  if (originPlaneDistance > GEOMETRY_EPSILON || directionPlaneDistance > GEOMETRY_EPSILON) {
    throw new Error("Rotation axis must be coplanar with the construction plane");
  }
  const radians = angleDegrees * Math.PI / 180;
  const relativeOrigin = subtract(frame.originMm, axis.originMm);
  const rotatedOrigin = add(axis.originMm, rotateVector(relativeOrigin, unitAxis, radians));
  const rotatedNormal = rotateVector(frame.normal, unitAxis, radians);
  const rotatedX = rotateVector(frame.xDirection, unitAxis, radians);
  return frameFromOriginNormalX(rotatedOrigin, rotatedNormal, rotatedX);
}
function localPointToWorld(frame, local) {
  const [x, y, z = 0] = local;
  assertFiniteNumber(x, "Local x coordinate");
  assertFiniteNumber(y, "Local y coordinate");
  assertFiniteNumber(z, "Local z coordinate");
  return add(
    add(frame.originMm, scale(frame.xDirection, x)),
    add(scale(frame.yDirection, y), scale(frame.normal, z))
  );
}
function rotateVector(value, unitAxis, radians) {
  const cosine = Math.cos(radians);
  const sine = Math.sin(radians);
  return add(
    add(scale(value, cosine), scale(cross(unitAxis, value), sine)),
    scale(unitAxis, dot(unitAxis, value) * (1 - cosine))
  );
}
function magnitude(value) {
  return Math.hypot(value[0], value[1], value[2]);
}
function canonicalVector(value) {
  return [canonical(value[0]), canonical(value[1]), canonical(value[2])];
}
function canonical(value) {
  return Object.is(value, -0) ? 0 : value;
}
function assertFiniteVector(value, label) {
  value.forEach((component) => assertFiniteNumber(component, label));
}
function assertFiniteNumber(value, label) {
  if (!Number.isFinite(value)) throw new Error(`${label} must be finite`);
}
function savedNativeIds(state) {
  return new Set(
    state.construction.planes.filter((plane) => plane.source === "saved").map((plane) => plane.nativeId)
  );
}
function assertFrameClose(actual, expected) {
  if (distance(actual.originMm, expected.originMm) > 0.01) {
    throw new Error(`Construction plane origin differs from requested frame: ${JSON.stringify(actual.originMm)}`);
  }
  for (const [label, left, right] of [
    ["normal", actual.normal, expected.normal],
    ["x direction", actual.xDirection, expected.xDirection],
    ["y direction", actual.yDirection, expected.yDirection]
  ]) {
    if (distance(left, right) > 1e-6) throw new Error(`Construction plane ${label} differs from requested frame`);
  }
}

// work/adapter/src/plasticity/references.ts
var import_node_crypto2 = require("node:crypto");
var STANDARD_PLANE_IDS = /* @__PURE__ */ new Set([
  "standard:top",
  "standard:bottom",
  "standard:left",
  "standard:right",
  "standard:front",
  "standard:back"
]);
var DatumRegistry = class {
  sessionId;
  documentToken;
  revision;
  points = /* @__PURE__ */ new Map();
  axes = /* @__PURE__ */ new Map();
  planes = /* @__PURE__ */ new Map();
  planeDefinitions = /* @__PURE__ */ new Map();
  constructor(sessionId) {
    if (!sessionId) throw new Error("Datum registry session ID is required");
    this.sessionId = sessionId;
  }
  sync(state) {
    if (this.documentToken !== void 0 && state.documentToken !== this.documentToken) this.clear();
    this.documentToken = state.documentToken;
    this.revision = state.revision;
  }
  addPoint(definition, pointMm) {
    const identity = this.nextIdentity();
    const record = {
      ...identity,
      identity,
      kind: "datum-point",
      pointMm: cloneVector(pointMm),
      definition: clone(definition),
      refreshedFromId: null
    };
    this.points.set(record.id, record);
    return record;
  }
  addAxis(definition, axis) {
    return this.storeAxis(definition, axis, null);
  }
  refreshPoint(id, pointMm) {
    const prior = this.requirePointRecord(id);
    if (prior.definition.type === "coordinates") throw new Error("Coordinate datum points are immutable and do not require refresh");
    const identity = this.nextIdentity();
    const refreshed = {
      ...identity,
      identity,
      kind: "datum-point",
      pointMm: cloneVector(pointMm),
      definition: clone(prior.definition),
      refreshedFromId: prior.id
    };
    this.points.set(refreshed.id, refreshed);
    return refreshed;
  }
  refreshAxis(id, axis) {
    const prior = this.requireAxisRecord(id);
    if (prior.definition.type === "origin-direction") throw new Error("Coordinate datum axes are immutable and do not require refresh");
    return this.storeAxis(prior.definition, axis, prior.id);
  }
  syncPlanes(descriptors) {
    this.assertSynced();
    this.planes.clear();
    for (const descriptor of descriptors) this.storePlane(descriptor);
  }
  putPlane(descriptor, definition) {
    if (STANDARD_PLANE_IDS.has(descriptor.id) || descriptor.source === "standard") {
      throw new Error("Standard construction planes cannot be replaced");
    }
    this.planeDefinitions.set(descriptor.nativeId, clone(definition));
    return this.storePlane(descriptor);
  }
  deletePlane(id) {
    if (STANDARD_PLANE_IDS.has(id)) throw new Error("Standard construction planes cannot be removed");
    const plane = this.getPlane(id);
    this.planes.delete(id);
    this.planeDefinitions.delete(plane.nativeId);
    return plane;
  }
  get(id) {
    const record = this.points.get(id) ?? this.axes.get(id) ?? this.planes.get(id);
    if (!record) throw new Error(`Unknown datum reference: ${id}`);
    return record;
  }
  getPlane(id) {
    const plane = this.planes.get(id);
    if (!plane) throw new Error(`Unknown construction plane reference: ${id}`);
    return plane;
  }
  listPoints() {
    return [...this.points.values()];
  }
  listAxes() {
    return [...this.axes.values()];
  }
  listPlanes() {
    return [...this.planes.values()];
  }
  requireCurrentPoint(identity, documentToken, revision) {
    this.assertCurrentIdentity(identity, documentToken, revision);
    const point = this.points.get(identity.id);
    if (!point) throw new Error(`Unknown datum point reference: ${identity.id}`);
    this.assertRecordIdentity(point, identity);
    return point;
  }
  requireCurrentAxis(identity, documentToken, revision) {
    this.assertCurrentIdentity(identity, documentToken, revision);
    const axis = this.axes.get(identity.id);
    if (!axis) throw new Error(`Unknown datum axis reference: ${identity.id}`);
    this.assertRecordIdentity(axis, identity);
    return axis;
  }
  requireCurrentPlane(identity, documentToken, revision) {
    this.assertCurrentIdentity(identity, documentToken, revision);
    const plane = this.planes.get(identity.id);
    if (!plane) throw new Error(`Unknown construction plane reference: ${identity.id}`);
    this.assertRecordIdentity(plane, identity);
    return plane;
  }
  storeAxis(definition, axis, refreshedFromId) {
    const identity = this.nextIdentity();
    const record = {
      ...identity,
      identity,
      kind: "datum-axis",
      originMm: cloneVector(axis.originMm),
      direction: normalize(axis.direction, "Datum axis direction"),
      definition: clone(definition),
      refreshedFromId
    };
    this.axes.set(record.id, record);
    return record;
  }
  storePlane(descriptor) {
    if (descriptor.source === "standard" && !STANDARD_PLANE_IDS.has(descriptor.id)) {
      throw new Error(`Unknown standard construction plane ID: ${descriptor.id}`);
    }
    if (descriptor.source === "saved" && STANDARD_PLANE_IDS.has(descriptor.id)) {
      throw new Error(`Saved construction plane cannot use reserved ID: ${descriptor.id}`);
    }
    const identity = this.identity(descriptor.id);
    const record = {
      ...clone(descriptor),
      ...identity,
      identity,
      kind: "construction-plane",
      definition: descriptor.source === "standard" ? { type: "standard" } : clone(this.planeDefinitions.get(descriptor.nativeId) ?? {
        type: "explicit",
        originMm: descriptor.originMm,
        normal: descriptor.normal,
        xDirection: descriptor.xDirection
      }),
      refreshedFromId: null
    };
    this.planes.set(record.id, record);
    return record;
  }
  requirePointRecord(id) {
    const point = this.points.get(id);
    if (!point) throw new Error(`Unknown datum point reference: ${id}`);
    return point;
  }
  requireAxisRecord(id) {
    const axis = this.axes.get(id);
    if (!axis) throw new Error(`Unknown datum axis reference: ${id}`);
    return axis;
  }
  nextIdentity() {
    return this.identity((0, import_node_crypto2.randomUUID)());
  }
  identity(id) {
    this.assertSynced();
    return {
      id,
      sessionId: this.sessionId,
      documentToken: this.documentToken,
      revision: this.revision
    };
  }
  assertCurrentIdentity(identity, documentToken, revision) {
    if (identity.sessionId !== this.sessionId) throw new Error("Datum reference belongs to another MCP session");
    if (identity.documentToken !== documentToken) throw new Error("Datum reference belongs to another Plasticity document");
    if (identity.revision !== revision) {
      throw new Error(`Stale datum reference: expected revision ${identity.revision}, current revision is ${revision}`);
    }
  }
  assertRecordIdentity(record, supplied) {
    if (record.sessionId !== supplied.sessionId || record.documentToken !== supplied.documentToken || record.revision !== supplied.revision) {
      throw new Error(`Stale datum reference identity: ${supplied.id}`);
    }
  }
  assertSynced() {
    if (this.documentToken === void 0 || this.revision === void 0) {
      throw new Error("Datum registry must be synchronized with a Plasticity document first");
    }
  }
  clear() {
    this.points.clear();
    this.axes.clear();
    this.planes.clear();
    this.planeDefinitions.clear();
  }
};
function cloneVector(value) {
  return [...value];
}
function clone(value) {
  return structuredClone(value);
}

// work/adapter/src/plasticity/semantic.ts
function resolvePoint(state, definition) {
  if (definition.type === "coordinates") return resolveGeometry(() => normalizePoint(definition.pointMm));
  if (definition.type === "face-center") {
    const matches2 = topologyMatches(state, definition.bodyId, "faces", definition.faceId);
    if (matches2.length !== 1) return matchFailure("face", matches2.length);
    return { status: "resolved", value: [...matches2[0].centerMm] };
  }
  const matches = topologyMatches(state, definition.bodyId, "edges", definition.edgeId);
  if (matches.length !== 1) return matchFailure("edge", matches.length);
  return { status: "resolved", value: [...matches[0].centerMm] };
}
function resolveAxis(state, definition, registry, refreshDependencies = false) {
  if (definition.type === "origin-direction") {
    return resolveGeometry(() => ({ originMm: normalizePoint(definition.originMm), direction: normalize(definition.direction, "Axis direction") }));
  }
  if (definition.type === "two-points") {
    return resolveGeometry(() => {
      const first = refreshDependencies ? pointForDerivedAxis(registry, definition.firstId, state) : currentPoint(registry, definition.firstId, state);
      const second = refreshDependencies ? pointForDerivedAxis(registry, definition.secondId, state) : currentPoint(registry, definition.secondId, state);
      return { originMm: [...first.pointMm], direction: normalize(subtract(second.pointMm, first.pointMm), "Two-point axis direction") };
    });
  }
  if (definition.type === "linear-edge") {
    const matches2 = topologyMatches(state, definition.bodyId, "edges", definition.edgeId);
    if (matches2.length !== 1) return matchFailure("edge", matches2.length);
    const edge = matches2[0];
    if (!edge.line) return { status: "unresolved", reason: `Edge ${definition.edgeId} is not linear` };
    return resolveGeometry(() => ({ originMm: [...edge.centerMm], direction: normalize(edge.tangent, "Linear edge direction") }));
  }
  const matches = topologyMatches(state, definition.bodyId, "faces", definition.faceId);
  if (matches.length !== 1) return matchFailure("face", matches.length);
  const face = matches[0];
  if (face.axisOriginMm === null || face.axisDirection === null || !/cylinder/i.test(face.surfaceType)) {
    return { status: "unresolved", reason: `Face ${definition.faceId} does not expose an exact cylindrical axis` };
  }
  return resolveGeometry(() => ({ originMm: [...face.axisOriginMm], direction: normalize(face.axisDirection, "Cylindrical face axis") }));
}
function resolvePlaneFrame(state, definition, registry) {
  return resolveGeometry(() => {
    if (definition.type === "explicit") {
      return frameFromOriginNormalX(definition.originMm, definition.normal, definition.xDirection);
    }
    if (definition.type === "three-points") {
      return frameFromThreePoints(
        currentPoint(registry, definition.firstId, state).pointMm,
        currentPoint(registry, definition.secondId, state).pointMm,
        currentPoint(registry, definition.thirdId, state).pointMm
      );
    }
    if (definition.type === "planar-face") {
      const matches = topologyMatches(state, definition.bodyId, "faces", definition.faceId);
      if (matches.length > 1) throw new AmbiguousResolution(matches.length);
      const face = matches[0];
      if (!face) throw new Error(`Face ${definition.faceId} was not found on body ${definition.bodyId}`);
      if (!face.planar) throw new Error(`Face ${definition.faceId} is not planar`);
      const reference = Math.abs(face.normal[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
      return offsetFrame(frameFromOriginNormalX(face.centerMm, face.normal, reference), definition.offsetMm);
    }
    if (definition.type === "offset") {
      return offsetFrame(currentPlane(registry, definition.planeId, state), definition.offsetMm);
    }
    return rotateFrameAboutAxis(
      currentPlane(registry, definition.planeId, state),
      currentAxis(registry, definition.axisId, state),
      definition.angleDegrees
    );
  });
}
function topologyMatches(state, bodyId, kind, topologyId) {
  return state.bodies.filter((body) => body.id === bodyId).flatMap((body) => body[kind].filter((item) => item.id === topologyId));
}
function matchFailure(kind, matches) {
  return matches > 1 ? { status: "ambiguous", matches } : { status: "unresolved", reason: `The requested ${kind} was not found` };
}
var AmbiguousResolution = class extends Error {
  matches;
  constructor(matches) {
    super(`Geometry reference matched ${matches} topology items`);
    this.matches = matches;
  }
};
function resolveGeometry(operation) {
  try {
    return { status: "resolved", value: operation() };
  } catch (error) {
    if (error instanceof AmbiguousResolution) return { status: "ambiguous", matches: error.matches };
    return { status: "unresolved", reason: error instanceof Error ? error.message : String(error) };
  }
}
function normalizePoint(point) {
  if (point.length !== 3 || point.some((value) => !Number.isFinite(value))) throw new Error("Point coordinates must be finite numbers");
  return [...point];
}
function currentPoint(registry, id, state) {
  const record = registry.get(id);
  if (record.kind !== "datum-point") throw new Error(`Datum reference is not a point: ${id}`);
  return registry.requireCurrentPoint(record.identity, state.documentToken, state.revision);
}
function pointForDerivedAxis(registry, id, state) {
  const record = registry.get(id);
  if (record.kind !== "datum-point") throw new Error(`Datum reference is not a point: ${id}`);
  if (record.documentToken !== state.documentToken) throw new Error(`Datum point belongs to another Plasticity document: ${id}`);
  if (record.revision === state.revision) return record;
  const resolved = resolvePoint(state, record.definition);
  if (resolved.status === "ambiguous") throw new AmbiguousResolution(resolved.matches);
  if (resolved.status === "unresolved") throw new Error(resolved.reason);
  return { pointMm: resolved.value };
}
function currentAxis(registry, id, state) {
  const record = registry.get(id);
  if (record.kind !== "datum-axis") throw new Error(`Datum reference is not an axis: ${id}`);
  return registry.requireCurrentAxis(record.identity, state.documentToken, state.revision);
}
function currentPlane(registry, id, state) {
  const record = registry.get(id);
  if (record.kind !== "construction-plane") throw new Error(`Datum reference is not a plane: ${id}`);
  return registry.requireCurrentPlane(record.identity, state.documentToken, state.revision);
}

// work/adapter/src/plasticity/cone-development.ts
var TAU = 2 * Math.PI;
var GEOMETRY_TOLERANCE_MM = 0.01;
function calculateConeDevelopment(input) {
  if (!Number.isFinite(input.basisRadiusMm) || input.basisRadiusMm <= 0) {
    throw new Error("Cone development requires a finite positive native cone radius");
  }
  if (!Number.isFinite(input.semiAngleRad) || input.semiAngleRad <= 0 || input.semiAngleRad >= Math.PI / 2) {
    throw new Error("Cone development requires a native semi-angle strictly between 0 and 90 degrees");
  }
  const axisLength = Math.hypot(...input.axisDirection);
  if (!Number.isFinite(axisLength) || axisLength <= 0) throw new Error("Cone development requires a finite nonzero native axis");
  if (input.circularBoundaries.length !== 2) {
    throw new Error("Cone development requires exactly two full circular boundaries");
  }
  if ([...input.axisOriginMm, ...input.axisDirection].some((value) => !Number.isFinite(value))) {
    throw new Error("Cone development axis values must be finite");
  }
  const axis = input.axisDirection.map((value) => value / axisLength);
  const tangent = Math.tan(input.semiAngleRad);
  const boundaries = input.circularBoundaries.map((boundary) => {
    if (boundary.pointOnCircleMm.some((value) => !Number.isFinite(value)) || !Number.isFinite(boundary.circumferenceMm) || boundary.circumferenceMm <= 0) {
      throw new Error("Cone development boundaries require finite points and positive circumferences");
    }
    const relative = boundary.pointOnCircleMm.map((value, index) => value - input.axisOriginMm[index]);
    const station = dot2(relative, axis);
    const radial = relative.map((value, index) => value - axis[index] * station);
    const measuredRadius = boundary.circumferenceMm / TAU;
    const pointRadius = Math.hypot(...radial);
    const expectedRadius = Math.abs(input.basisRadiusMm + station * tangent);
    if (expectedRadius <= 0 || Math.abs(measuredRadius - expectedRadius) > GEOMETRY_TOLERANCE_MM || Math.abs(pointRadius - expectedRadius) > GEOMETRY_TOLERANCE_MM) {
      throw new Error("Circular boundary does not match the native cone at its axial position");
    }
    return { station, radius: measuredRadius };
  });
  const stationDistanceMm = Math.abs(boundaries[0].station - boundaries[1].station);
  if (stationDistanceMm <= GEOMETRY_TOLERANCE_MM) {
    throw new Error("Cone development boundaries must lie on distinct axial planes");
  }
  const radii = boundaries.map((boundary) => boundary.radius).sort((first, second) => first - second);
  const radialDifferenceMm = radii[1] - radii[0];
  if (radialDifferenceMm <= GEOMETRY_TOLERANCE_MM) {
    throw new Error("Cone development boundaries must have distinct positive radii");
  }
  const slantLengthMm = Math.hypot(stationDistanceMm, radialDifferenceMm);
  const includedAngleRad = TAU * radialDifferenceMm / slantLengthMm;
  const innerRadiusMm = slantLengthMm * radii[0] / radialDifferenceMm;
  const outerRadiusMm = slantLengthMm * radii[1] / radialDifferenceMm;
  if (![slantLengthMm, includedAngleRad, innerRadiusMm, outerRadiusMm].every(Number.isFinite) || includedAngleRad <= 0 || includedAngleRad >= TAU || innerRadiusMm <= 0 || outerRadiusMm <= innerRadiusMm) {
    throw new Error("Native cone dimensions do not define a finite annular-sector development");
  }
  return { axialHeightMm: stationDistanceMm, innerRadiusMm, outerRadiusMm, includedAngleRad, slantLengthMm };
}
function planConeDevelopmentCurves(originMm, development) {
  if (originMm.some((value) => !Number.isFinite(value))) throw new Error("Cone development placement origin must be finite");
  if (![development.innerRadiusMm, development.outerRadiusMm, development.includedAngleRad].every(Number.isFinite) || development.innerRadiusMm <= 0 || development.outerRadiusMm <= development.innerRadiusMm || development.includedAngleRad <= 0 || development.includedAngleRad >= TAU) {
    throw new Error("Cone development profile dimensions are invalid");
  }
  const angleDeg = development.includedAngleRad * 180 / Math.PI;
  const point = (radius, angle) => [
    originMm[0] + radius * Math.cos(angle),
    originMm[1] + radius * Math.sin(angle),
    originMm[2]
  ];
  return {
    arcs: [
      { centerMm: [...originMm], radiusMm: development.outerRadiusMm, startAngleDegrees: 0, sweepAngleDegrees: angleDeg },
      { centerMm: [...originMm], radiusMm: development.innerRadiusMm, startAngleDegrees: angleDeg, sweepAngleDegrees: -angleDeg }
    ],
    radialSegments: [
      [point(development.outerRadiusMm, development.includedAngleRad), point(development.innerRadiusMm, development.includedAngleRad)],
      [point(development.innerRadiusMm, 0), point(development.outerRadiusMm, 0)]
    ],
    normal: [0, 0, 1],
    xDirection: [1, 0, 0]
  };
}
function dot2(first, second) {
  return first[0] * second[0] + first[1] * second[1] + first[2] * second[2];
}

// work/adapter/src/plasticity/print-orientation.ts
function quaternionFromXyzDegrees(rotationDeg) {
  if (!rotationDeg.every(Number.isFinite)) throw new Error("Print orientation angles must be finite");
  const half = rotationDeg.map((angle) => angle * Math.PI / 360);
  const [sx, sy, sz] = half.map(Math.sin);
  const [cx, cy, cz] = half.map(Math.cos);
  const qx = [sx, 0, 0, cx];
  const qy = [0, sy, 0, cy];
  const qz = [0, 0, sz, cz];
  return multiplyQuaternion(multiplyQuaternion(qz, qy), qx);
}
function multiplyQuaternion(left, right) {
  const [x1, y1, z1, w1] = left;
  const [x2, y2, z2, w2] = right;
  return [
    w1 * x2 + x1 * w2 + y1 * z2 - z1 * y2,
    w1 * y2 - x1 * z2 + y1 * w2 + z1 * x2,
    w1 * z2 + x1 * y2 - y1 * x2 + z1 * w2,
    w1 * w2 - x1 * x2 - y1 * y2 - z1 * z2
  ];
}

// work/adapter/src/plasticity/curve-span-count.ts
function countActiveCurveSpans(normalizedKnotParameters) {
  const breaks = /* @__PURE__ */ new Set(["0", "1"]);
  for (const parameter of normalizedKnotParameters) {
    if (!Number.isFinite(parameter) || parameter < -1e-10 || parameter > 1 + 1e-10) continue;
    const clamped = Math.max(0, Math.min(1, parameter));
    breaks.add(Number(clamped.toPrecision(14)).toString());
  }
  return Math.max(0, breaks.size - 1);
}

// work/adapter/src/plasticity/member-geometry.ts
var NATIVE_LINEAR_TOLERANCE_MM = 1e-5;
var ANGULAR_TOLERANCE = 1e-8;
function verifyRectangularTopology(topology, frame) {
  const reasons = /* @__PURE__ */ new Set();
  const axes = memberAxes(frame, reasons);
  if (!topology.solid) reasons.add("body-is-not-solid");
  if (topology.checkCodes.length > 0) reasons.add("native-check-failed");
  if (topology.vertices.length !== 8) reasons.add("expected-eight-vertices");
  if (topology.edges.length !== 12) reasons.add("expected-twelve-edges");
  if (topology.faces.length !== 6) reasons.add("expected-six-faces");
  if (!axes) return unsupported(reasons);
  const vertexById = uniqueMap(topology.vertices, (vertex) => vertex.id, "duplicate-vertex-id", reasons);
  const edgeById = uniqueMap(topology.edges, (edge) => edge.id, "duplicate-edge-id", reasons);
  const faceById = uniqueMap(topology.faces, (face) => face.id, "duplicate-face-id", reasons);
  for (const vertex of topology.vertices) {
    if (!Number.isInteger(vertex.id) || !finiteVector(vertex.pointMm)) reasons.add("invalid-vertex");
  }
  if (hasCoincidentVertices(topology.vertices)) reasons.add("coincident-vertices");
  const projected = /* @__PURE__ */ new Map();
  for (const vertex of topology.vertices) {
    projected.set(vertex.id, axes.map((axis) => dot3(vertex.pointMm, axis)));
  }
  const levels = [0, 1, 2].map((axisIndex) => clusterLevels(
    topology.vertices.map((vertex) => projected.get(vertex.id)[axisIndex])
  ));
  if (levels.some((axisLevels) => axisLevels.length !== 2)) reasons.add("vertices-do-not-form-cartesian-prism");
  const cornerByVertex = /* @__PURE__ */ new Map();
  if (levels.every((axisLevels) => axisLevels.length === 2)) {
    const seenCorners = /* @__PURE__ */ new Set();
    for (const vertex of topology.vertices) {
      const point = projected.get(vertex.id);
      const corner = point.map((coordinate, axisIndex) => nearestLevel(coordinate, levels[axisIndex]));
      if (corner.some((index) => index < 0)) {
        reasons.add("vertices-do-not-form-cartesian-prism");
        continue;
      }
      const key = corner.join(":");
      if (seenCorners.has(key)) reasons.add("duplicate-prism-corner");
      seenCorners.add(key);
      cornerByVertex.set(vertex.id, corner);
    }
    if (seenCorners.size !== 8) reasons.add("vertices-do-not-form-cartesian-prism");
  }
  const edgeFamilies = [0, 0, 0];
  const vertexDegree = /* @__PURE__ */ new Map();
  const vertexPairs = /* @__PURE__ */ new Set();
  for (const edge of topology.edges) {
    if (!edge.linear) reasons.add("nonlinear-edge");
    if (edge.vertices[0] === edge.vertices[1] || !vertexById.has(edge.vertices[0]) || !vertexById.has(edge.vertices[1])) {
      reasons.add("invalid-edge-vertices");
    } else {
      const pair2 = [...edge.vertices].sort((left, right) => left - right).join(":");
      if (vertexPairs.has(pair2)) reasons.add("duplicate-edge-vertices");
      vertexPairs.add(pair2);
      vertexDegree.set(edge.vertices[0], (vertexDegree.get(edge.vertices[0]) ?? 0) + 1);
      vertexDegree.set(edge.vertices[1], (vertexDegree.get(edge.vertices[1]) ?? 0) + 1);
      const first = cornerByVertex.get(edge.vertices[0]);
      const second = cornerByVertex.get(edge.vertices[1]);
      if (first && second) {
        const changed = first.flatMap((value, index) => value === second[index] ? [] : [index]);
        if (changed.length !== 1) reasons.add("edge-is-not-prism-side");
        else {
          const family = changed[0];
          edgeFamilies[family] = (edgeFamilies[family] ?? 0) + 1;
        }
      }
    }
    if (edge.faceIds.length !== 2 || new Set(edge.faceIds).size !== 2) reasons.add("edge-is-not-manifold");
    for (const faceId of edge.faceIds) {
      const face = faceById.get(faceId);
      if (!face || !face.edgeIds.includes(edge.id)) reasons.add("inconsistent-face-edge-incidence");
    }
  }
  if ([...vertexDegree.values()].some((degree) => degree !== 3) || vertexDegree.size !== 8) reasons.add("invalid-vertex-degree");
  if (edgeFamilies.some((count) => count !== 4)) reasons.add("invalid-edge-families");
  const faceFamilies = [0, 0, 0];
  for (const face of topology.faces) {
    if (!face.planar) reasons.add("nonplanar-face");
    if (face.edgeIds.length !== 4 || new Set(face.edgeIds).size !== 4) reasons.add("face-is-not-quadrilateral");
    const faceEdges = face.edgeIds.map((edgeId) => edgeById.get(edgeId));
    if (faceEdges.some((edge) => edge === void 0)) {
      reasons.add("unknown-face-edge");
      continue;
    }
    const faceVertexIds = new Set(faceEdges.flatMap((edge) => edge.vertices));
    if (faceEdges.some((edge) => !edge.faceIds.includes(face.id))) reasons.add("inconsistent-face-edge-incidence");
    if (faceVertexIds.size !== 4) reasons.add("face-is-not-rectangular-cycle");
    const faceDegrees = /* @__PURE__ */ new Map();
    for (const edge of faceEdges) {
      for (const vertexId of edge.vertices) faceDegrees.set(vertexId, (faceDegrees.get(vertexId) ?? 0) + 1);
    }
    if ([...faceDegrees.values()].some((degree) => degree !== 2)) reasons.add("face-is-not-rectangular-cycle");
    const corners = [...faceVertexIds].map((id) => cornerByVertex.get(id)).filter((value) => value !== void 0);
    if (corners.length !== 4) continue;
    const fixed = [0, 1, 2].filter((axisIndex) => corners.every((corner) => corner[axisIndex] === corners[0][axisIndex]));
    if (fixed.length !== 1) {
      reasons.add("face-is-not-prism-plane");
      continue;
    }
    const family = fixed[0];
    faceFamilies[family] = (faceFamilies[family] ?? 0) + 1;
    const normal = normalize2(face.normal);
    if (!normal) {
      reasons.add("invalid-face-normal");
      continue;
    }
    const side = corners[0][family];
    const outward = side === 0 ? -1 : 1;
    if (dot3(normal, axes[family]) * outward < 1 - ANGULAR_TOLERANCE) reasons.add("face-normal-is-not-outward");
  }
  if (faceFamilies.some((count) => count !== 2)) reasons.add("invalid-face-families");
  if (reasons.size > 0) return unsupported(reasons);
  const dimensions = levels.map((axisLevels) => axisLevels[1] - axisLevels[0]);
  if (dimensions.some((dimension) => !Number.isFinite(dimension) || dimension <= NATIVE_LINEAR_TOLERANCE_MM)) {
    return { status: "unsupported", reasons: ["degenerate-dimensions"] };
  }
  return {
    status: "verified",
    lengthMm: stableMeasurement(dimensions[0]),
    widthMm: stableMeasurement(dimensions[1]),
    heightMm: stableMeasurement(dimensions[2])
  };
}
async function inspectRectangularMember(runtime, request, sessionId) {
  if (!sessionId) throw new Error("MCP session ID is required");
  const before = await runtime.getState();
  const binding5 = {
    sessionId,
    documentToken: before.documentToken,
    revision: request.revision,
    bodyId: request.bodyId
  };
  if (before.revision !== request.revision) return unsupportedEvidence(binding5, ["stale-reference"]);
  if (!before.bodies.some((body) => body.id === request.bodyId)) return unsupportedEvidence(binding5, ["unknown-body"]);
  const topology = await runtime.readNative(nativeFunction`function (args) {
    const mm = value => value * 1000;
    const point = value => [mm(value.x), mm(value.y), mm(value.z)];
    const direction = value => [value.x, value.y, value.z];
    for (const [versionId, item] of nativeApi.geo.geometryModel) {
      const bodyId = nativeApi.db.lookupStableId(versionId);
      if (bodyId !== args.bodyId) continue;
      const model = item.model;
      if (!model || typeof model.Check !== 'function') return null;
      const faceViews = item.view?.high?.faces;
      const edgeViews = item.view?.high?.edges;
      const faceIdByEntity = new Map();
      const edgeIdByEntity = new Map();
      for (let index = 0; index < (faceViews?.versionIds?.length ?? 0); index += 1) {
        const view = faceViews.get(index);
        if (view) faceIdByEntity.set(view.entityId, String(faceViews.versionIds[index]));
      }
      for (let index = 0; index < (edgeViews?.versionIds?.length ?? 0); index += 1) {
        const view = edgeViews.get(index);
        if (view) edgeIdByEntity.set(view.entityId, String(edgeViews.versionIds[index]));
      }
      const vertexById = new Map();
      const vertexConflicts = [];
      const putVertex = (vertex, nativePoint) => {
        const id = Number(vertex?.Id?.());
        if (!Number.isInteger(id)) return;
        const pointMm = point(nativePoint);
        const prior = vertexById.get(id);
        if (prior && prior.pointMm.some((value, index) => Math.abs(value - pointMm[index]) > ${NATIVE_LINEAR_TOLERANCE_MM})) {
          vertexConflicts.push({ id, pointMm });
        } else if (!prior) vertexById.set(id, { id, pointMm });
      };
      const modelEdges = model.GetEdges();
      const edges = [];
      for (let index = 0; index < modelEdges.Size(); index += 1) {
        const edge = modelEdges.Get(index);
        const id = edgeIdByEntity.get(edge.Id());
        const vertices = edge.GetVertices();
        const start = edge.GetPointAndTangent(0).position;
        const end = edge.GetPointAndTangent(1).position;
        putVertex(vertices.left, typeof vertices.left?.GetPoint === 'function' ? vertices.left.GetPoint() : start);
        putVertex(vertices.right, typeof vertices.right?.GetPoint === 'function' ? vertices.right.GetPoint() : end);
        const adjacentFaces = edge.GetFaces();
        const faceIds = [];
        for (let faceIndex = 0; faceIndex < adjacentFaces.Size(); faceIndex += 1) {
          const faceId = faceIdByEntity.get(adjacentFaces.Get(faceIndex).Id());
          if (faceId) faceIds.push(faceId);
        }
        edges.push({
          id: id ?? 'unmapped-edge:' + edge.Id(),
          linear: edge.IsLine(),
          vertices: [Number(vertices.left?.Id?.()), Number(vertices.right?.Id?.())],
          faceIds,
        });
      }
      const modelFaces = model.GetFaces();
      const faces = [];
      for (let index = 0; index < modelFaces.Size(); index += 1) {
        const face = modelFaces.Get(index);
        const id = faceIdByEntity.get(face.Id());
        const faceEdges = face.GetEdges();
        const edgeIds = [];
        for (let edgeIndex = 0; edgeIndex < faceEdges.Size(); edgeIndex += 1) {
          const edgeId = edgeIdByEntity.get(faceEdges.Get(edgeIndex).Id());
          if (edgeId) edgeIds.push(edgeId);
        }
        faces.push({
          id: id ?? 'unmapped-face:' + face.Id(),
          planar: face.IsPlanar(),
          normal: direction(face.FindMidpoint().normal),
          edgeIds,
        });
      }
      return {
        solid: item.view?.constructor?.name === 'Solid',
        checkCodes: Array.from(model.Check(), Number),
        vertices: [...vertexById.values(), ...vertexConflicts],
        edges,
        faces,
      };
    }
    return null;
  }`, [], [{ bodyId: request.bodyId }]);
  const after = await runtime.getState();
  if (after.documentToken !== before.documentToken || after.revision !== before.revision) {
    return unsupportedEvidence(binding5, ["stale-reference"]);
  }
  if (!topology) return unsupportedEvidence(binding5, ["native-topology-unavailable"]);
  const verification = verifyRectangularTopology(topology, request);
  if (verification.status === "unsupported") return unsupportedEvidence(binding5, verification.reasons);
  return {
    binding: binding5,
    status: "verified",
    dimensions: {
      lengthMm: verification.lengthMm,
      widthMm: verification.widthMm,
      heightMm: verification.heightMm
    },
    source: "native-brep",
    reasons: []
  };
}
function memberAxes(frame, reasons) {
  const length = normalize2(frame.lengthAxis);
  const height = normalize2(frame.heightAxis);
  if (!length || !height) {
    reasons.add("invalid-member-axes");
    return null;
  }
  if (Math.abs(dot3(length, height)) > ANGULAR_TOLERANCE) {
    reasons.add("member-axes-are-not-perpendicular");
    return null;
  }
  const width = normalize2(cross2(height, length));
  if (!width) {
    reasons.add("invalid-member-axes");
    return null;
  }
  return [length, width, height];
}
function unsupported(reasons) {
  return { status: "unsupported", reasons: [...reasons].sort() };
}
function unsupportedEvidence(binding5, reasons) {
  return { binding: binding5, status: "unsupported", source: "native-brep", reasons: [...new Set(reasons)].sort() };
}
function uniqueMap(items, key, reason, reasons) {
  const result = /* @__PURE__ */ new Map();
  for (const item of items) {
    const value = key(item);
    if (result.has(value)) reasons.add(reason);
    result.set(value, item);
  }
  return result;
}
function hasCoincidentVertices(vertices) {
  return vertices.some((left, index) => vertices.slice(index + 1).some(
    (right) => Math.hypot(...left.pointMm.map((value, axis) => value - right.pointMm[axis])) <= NATIVE_LINEAR_TOLERANCE_MM
  ));
}
function clusterLevels(values) {
  if (values.some((value) => !Number.isFinite(value))) return [];
  const sorted = [...values].sort((left, right) => left - right);
  const levels = [];
  for (const value of sorted) {
    const prior = levels.at(-1);
    if (prior === void 0 || Math.abs(value - prior) > NATIVE_LINEAR_TOLERANCE_MM) levels.push(value);
  }
  return levels;
}
function nearestLevel(value, levels) {
  const index = levels.findIndex((level) => Math.abs(value - level) <= NATIVE_LINEAR_TOLERANCE_MM);
  return index;
}
function normalize2(vector) {
  if (!finiteVector(vector)) return null;
  const length = Math.hypot(...vector);
  if (length <= Number.EPSILON) return null;
  return vector.map((value) => value / length);
}
function dot3(left, right) {
  return left[0] * right[0] + left[1] * right[1] + left[2] * right[2];
}
function cross2(left, right) {
  return [
    left[1] * right[2] - left[2] * right[1],
    left[2] * right[0] - left[0] * right[2],
    left[0] * right[1] - left[1] * right[0]
  ];
}
function finiteVector(vector) {
  return vector.length === 3 && vector.every(Number.isFinite);
}
function stableMeasurement(value) {
  return Math.round(value * 1e9) / 1e9;
}

// work/adapter/src/strength/section-geometry.ts
var import_node_crypto3 = require("node:crypto");
var CLOSURE_TOLERANCE_MM = 1e-5;
var GEOMETRY_TOLERANCE = 1e-9;
var MAX_SWEEP = 2 * Math.PI;
function integrateSection(loops) {
  validateLoops(loops);
  const depths = containmentDepths(loops);
  if (depths.filter((depth) => depth === 0).length !== 1) {
    throw new Error("Section must contain exactly one outer island");
  }
  const total = emptyIntegrals();
  const normalizedLoops = [];
  for (let index = 0; index < loops.length; index += 1) {
    const loop = loops[index];
    const raw = integrateLoop(loop);
    if (Math.abs(raw.area) <= GEOMETRY_TOLERANCE) throw new Error("Section loop has non-positive area");
    const desiredSign = depths[index] % 2 === 0 ? 1 : -1;
    const factor = Math.sign(raw.area) === desiredSign ? 1 : -1;
    addIntegrals(total, raw, factor);
    normalizedLoops.push(factor === 1 ? loop : reverseLoop(loop));
  }
  assertFiniteIntegrals(total);
  if (!(total.area > GEOMETRY_TOLERANCE)) throw new Error("Section has non-positive area");
  const centroidX = total.firstX / total.area;
  const centroidY = total.firstY / total.area;
  let ixx = total.ixx - total.area * centroidY ** 2;
  let iyy = total.iyy - total.area * centroidX ** 2;
  let ixy = total.ixy - total.area * centroidX * centroidY;
  const scale8 = Math.max(1, Math.abs(total.ixx), Math.abs(total.iyy));
  if (Math.abs(ixx) <= scale8 * 1e-13) ixx = 0;
  if (Math.abs(iyy) <= scale8 * 1e-13) iyy = 0;
  if (Math.abs(ixy) <= scale8 * 1e-13) ixy = 0;
  if (![centroidX, centroidY, ixx, iyy, ixy].every(Number.isFinite)) {
    throw new Error("Section integration produced a non-finite result");
  }
  const determinant2 = ixx * iyy - ixy ** 2;
  if (!(ixx > 0) || !(iyy > 0) || !(determinant2 > 0) || !Number.isFinite(determinant2)) {
    throw new Error("Section inertia tensor has a non-positive determinant");
  }
  const average = (ixx + iyy) / 2;
  const radius = Math.hypot((ixx - iyy) / 2, ixy);
  const major = average + radius;
  const minor = average - radius;
  const angleDegrees = 0.5 * Math.atan2(-2 * ixy, ixx - iyy) * 180 / Math.PI;
  const kinds = new Set(loops.flatMap((loop) => loop.segments.map((segment) => segment.kind === "line" ? "line" : "circle")));
  return {
    areaMm2: total.area,
    centroidLocalMm: [centroidX, centroidY],
    ixxMm4: ixx,
    iyyMm4: iyy,
    ixyMm4: ixy,
    principal: { majorMm4: major, minorMm4: minor, angleDegrees },
    innerLoopCount: depths.filter((depth) => depth % 2 === 1).length,
    boundaryKinds: ["line", "circle"].filter((kind) => kinds.has(kind)),
    rectangular: loops.length === 1 && isRectangle(normalizedLoops[0]),
    topologySignature: topologySignature(normalizedLoops)
  };
}
function validateLoops(loops) {
  if (loops.length === 0) throw new Error("Section requires at least one closed loop");
  for (const [loopIndex, loop] of loops.entries()) {
    if (loop.segments.length === 0) throw new Error(`Section loop ${loopIndex} is empty`);
    for (const [segmentIndex, segment] of loop.segments.entries()) {
      validateSegment(segment, loopIndex, segmentIndex);
      const next = loop.segments[(segmentIndex + 1) % loop.segments.length];
      if (distance2(segmentEnd(segment), segmentStart(next)) > CLOSURE_TOLERANCE_MM) {
        throw new Error(`Section loop ${loopIndex} is open at segment ${segmentIndex}`);
      }
    }
  }
  rejectBoundaryIntersections(loops);
}
function validateSegment(segment, loopIndex, segmentIndex) {
  const values = segment.kind === "line" ? [...segment.start, ...segment.end] : [...segment.center, segment.radius, segment.startRadians, segment.sweepRadians];
  if (!values.every(Number.isFinite)) throw new Error(`Section segment ${loopIndex}:${segmentIndex} must be finite`);
  if (segment.kind === "line") {
    if (distance2(segment.start, segment.end) <= GEOMETRY_TOLERANCE) throw new Error("Section contains a zero-length line");
    return;
  }
  if (!(segment.radius > 0)) throw new Error("Arc radius must be positive");
  if (!(Math.abs(segment.sweepRadians) > GEOMETRY_TOLERANCE)) throw new Error("Arc sweep must be nonzero");
  if (Math.abs(segment.sweepRadians) > MAX_SWEEP + GEOMETRY_TOLERANCE) {
    throw new Error("Arc sweep cannot exceed one full circle");
  }
  if (![segment.radius ** 2, segment.radius ** 4].every(Number.isFinite)) {
    throw new Error("Arc radius causes non-finite integration overflow");
  }
}
function containmentDepths(loops) {
  return loops.map((loop, index) => {
    const point = segmentStart(loop.segments[0]);
    return loops.reduce((depth, candidate, candidateIndex) => candidateIndex !== index && pointInLoop(point, candidate) ? depth + 1 : depth, 0);
  });
}
function pointInLoop(point, loop) {
  let crossings = 0;
  for (const segment of loop.segments) {
    if (segment.kind === "line") {
      const [x1, y1] = segment.start;
      const [x2, y2] = segment.end;
      if (y1 > point[1] !== y2 > point[1]) {
        const x = x1 + (point[1] - y1) * (x2 - x1) / (y2 - y1);
        if (x > point[0]) crossings += 1;
      }
      continue;
    }
    const normalized = (point[1] - segment.center[1]) / segment.radius;
    if (normalized < -1 - GEOMETRY_TOLERANCE || normalized > 1 + GEOMETRY_TOLERANCE) continue;
    const base = Math.asin(Math.max(-1, Math.min(1, normalized)));
    for (const angle of uniqueAngles([base, Math.PI - base])) {
      const fraction = arcFraction(angle, segment);
      if (fraction === null || fraction < -GEOMETRY_TOLERANCE || fraction >= 1 - GEOMETRY_TOLERANCE) continue;
      if (Math.abs(Math.cos(angle)) <= GEOMETRY_TOLERANCE) continue;
      const x = segment.center[0] + segment.radius * Math.cos(angle);
      if (x > point[0]) crossings += 1;
    }
  }
  return crossings % 2 === 1;
}
function integrateLoop(loop) {
  const result = emptyIntegrals();
  for (const segment of loop.segments) addIntegrals(result, integrateSegment(segment), 1);
  assertFiniteIntegrals(result);
  return result;
}
function integrateSegment(segment) {
  if (segment.kind === "line") {
    const [x0, y0] = segment.start;
    const [x1, y1] = segment.end;
    const x2 = [x0, x1 - x0];
    const y2 = [y0, y1 - y0];
    const xPrime2 = x1 - x0;
    const yPrime2 = y1 - y0;
    return {
      area: 0.5 * integratePolynomial(subtractPolynomial(scalePolynomial(x2, yPrime2), scalePolynomial(y2, xPrime2))),
      firstX: 0.5 * yPrime2 * integratePolynomial(powerPolynomial(x2, 2)),
      firstY: -0.5 * xPrime2 * integratePolynomial(powerPolynomial(y2, 2)),
      ixx: -xPrime2 / 3 * integratePolynomial(powerPolynomial(y2, 3)),
      iyy: yPrime2 / 3 * integratePolynomial(powerPolynomial(x2, 3)),
      ixy: 0.5 * yPrime2 * integratePolynomial(multiplyPolynomial(powerPolynomial(x2, 2), y2))
    };
  }
  const cosine = /* @__PURE__ */ new Map([[1, [0.5, 0]], [-1, [0.5, 0]]]);
  const sine = /* @__PURE__ */ new Map([[1, [0, -0.5]], [-1, [0, 0.5]]]);
  const x = addFourier(constantFourier(segment.center[0]), scaleFourier(cosine, segment.radius));
  const y = addFourier(constantFourier(segment.center[1]), scaleFourier(sine, segment.radius));
  const xPrime = scaleFourier(sine, -segment.radius);
  const yPrime = scaleFourier(cosine, segment.radius);
  const integral = (series) => integrateFourier(series, segment.startRadians, segment.sweepRadians);
  return {
    area: 0.5 * integral(subtractFourier(multiplyFourier(x, yPrime), multiplyFourier(y, xPrime))),
    firstX: 0.5 * integral(multiplyFourier(powerFourier(x, 2), yPrime)),
    firstY: -0.5 * integral(multiplyFourier(powerFourier(y, 2), xPrime)),
    ixx: -1 / 3 * integral(multiplyFourier(powerFourier(y, 3), xPrime)),
    iyy: 1 / 3 * integral(multiplyFourier(powerFourier(x, 3), yPrime)),
    ixy: 0.5 * integral(multiplyFourier(multiplyFourier(powerFourier(x, 2), y), yPrime))
  };
}
function integratePolynomial(value) {
  return value.reduce((sum, coefficient, power) => sum + coefficient / (power + 1), 0);
}
function scalePolynomial(value, factor) {
  return value.map((coefficient) => coefficient * factor);
}
function subtractPolynomial(left, right) {
  return Array.from({ length: Math.max(left.length, right.length) }, (_, index) => (left[index] ?? 0) - (right[index] ?? 0));
}
function multiplyPolynomial(left, right) {
  const result = Array.from({ length: left.length + right.length - 1 }, () => 0);
  for (let leftIndex = 0; leftIndex < left.length; leftIndex += 1) {
    for (let rightIndex = 0; rightIndex < right.length; rightIndex += 1) {
      result[leftIndex + rightIndex] += left[leftIndex] * right[rightIndex];
    }
  }
  return result;
}
function powerPolynomial(value, exponent) {
  let result = [1];
  for (let index = 0; index < exponent; index += 1) result = multiplyPolynomial(result, value);
  return result;
}
function emptyIntegrals() {
  return { area: 0, firstX: 0, firstY: 0, ixx: 0, iyy: 0, ixy: 0 };
}
function addIntegrals(target, source, factor) {
  target.area += factor * source.area;
  target.firstX += factor * source.firstX;
  target.firstY += factor * source.firstY;
  target.ixx += factor * source.ixx;
  target.iyy += factor * source.iyy;
  target.ixy += factor * source.ixy;
}
function assertFiniteIntegrals(value) {
  if (!Object.values(value).every(Number.isFinite)) throw new Error("Section integration produced non-finite overflow");
}
function constantFourier(value) {
  return /* @__PURE__ */ new Map([[0, [value, 0]]]);
}
function addFourier(left, right) {
  const result = new Map(left);
  for (const [power, value] of right) result.set(power, addComplex(result.get(power) ?? [0, 0], value));
  return result;
}
function subtractFourier(left, right) {
  return addFourier(left, scaleFourier(right, -1));
}
function scaleFourier(value, factor) {
  return new Map([...value].map(([power, coefficient]) => [power, scaleComplex(coefficient, factor)]));
}
function multiplyFourier(left, right) {
  const result = /* @__PURE__ */ new Map();
  for (const [leftPower, leftValue] of left) {
    for (const [rightPower, rightValue] of right) {
      const power = leftPower + rightPower;
      result.set(power, addComplex(result.get(power) ?? [0, 0], multiplyComplex(leftValue, rightValue)));
    }
  }
  return result;
}
function powerFourier(value, exponent) {
  let result = constantFourier(1);
  for (let index = 0; index < exponent; index += 1) result = multiplyFourier(result, value);
  return result;
}
function integrateFourier(value, start, sweep) {
  const end = start + sweep;
  let result = [0, 0];
  for (const [power, coefficient] of value) {
    if (power === 0) {
      result = addComplex(result, scaleComplex(coefficient, sweep));
      continue;
    }
    const numerator = subtractComplex(exponential(power * end), exponential(power * start));
    const factor = [numerator[1] / power, -numerator[0] / power];
    result = addComplex(result, multiplyComplex(coefficient, factor));
  }
  if (Math.abs(result[1]) > Math.max(1, Math.abs(result[0])) * 1e-10) {
    throw new Error("Section integration produced a non-real Fourier result");
  }
  return result[0];
}
function addComplex(left, right) {
  return [left[0] + right[0], left[1] + right[1]];
}
function subtractComplex(left, right) {
  return [left[0] - right[0], left[1] - right[1]];
}
function scaleComplex(value, factor) {
  return [value[0] * factor, value[1] * factor];
}
function multiplyComplex(left, right) {
  return [left[0] * right[0] - left[1] * right[1], left[0] * right[1] + left[1] * right[0]];
}
function exponential(angle) {
  return [Math.cos(angle), Math.sin(angle)];
}
function rejectBoundaryIntersections(loops) {
  for (let firstLoop = 0; firstLoop < loops.length; firstLoop += 1) {
    const firstSegments = loops[firstLoop].segments;
    for (let firstIndex = 0; firstIndex < firstSegments.length; firstIndex += 1) {
      for (let secondLoop = firstLoop; secondLoop < loops.length; secondLoop += 1) {
        const secondSegments = loops[secondLoop].segments;
        const startIndex = secondLoop === firstLoop ? firstIndex + 1 : 0;
        for (let secondIndex = startIndex; secondIndex < secondSegments.length; secondIndex += 1) {
          const intersections = segmentIntersections(firstSegments[firstIndex], secondSegments[secondIndex]);
          if (intersections === "overlap") throw new Error("Section boundary has a self-intersection or overlap");
          if (intersections.length === 0) continue;
          const adjacent = firstLoop === secondLoop && (secondIndex === firstIndex + 1 || firstIndex === 0 && secondIndex === firstSegments.length - 1);
          if (!adjacent) throw new Error("Section boundary has a self-intersection");
          const shared = firstSegments.length === 2 ? [segmentStart(firstSegments[firstIndex]), segmentEnd(firstSegments[firstIndex])] : [secondIndex === firstIndex + 1 ? segmentEnd(firstSegments[firstIndex]) : segmentStart(firstSegments[firstIndex])];
          if (intersections.some((point) => shared.every((candidate) => distance2(point, candidate) > CLOSURE_TOLERANCE_MM))) {
            throw new Error("Section boundary has a self-intersection");
          }
        }
      }
    }
  }
}
function segmentIntersections(first, second) {
  if (first.kind === "line" && second.kind === "line") return lineLineIntersections(first, second);
  if (first.kind === "line" && second.kind === "arc") return lineArcIntersections(first, second);
  if (first.kind === "arc" && second.kind === "line") return lineArcIntersections(second, first);
  return arcArcIntersections(first, second);
}
function lineLineIntersections(first, second) {
  const r = subtractPoint(first.end, first.start);
  const s = subtractPoint(second.end, second.start);
  const denominator = cross22(r, s);
  const offset = subtractPoint(second.start, first.start);
  if (Math.abs(denominator) <= GEOMETRY_TOLERANCE) {
    if (Math.abs(cross22(offset, r)) > GEOMETRY_TOLERANCE) return [];
    const rr = dot22(r, r);
    const values = [dot22(offset, r) / rr, dot22(subtractPoint(second.end, first.start), r) / rr].sort((a, b) => a - b);
    const low = Math.max(0, values[0]);
    const high = Math.min(1, values[1]);
    if (high < low - GEOMETRY_TOLERANCE) return [];
    if (high - low > GEOMETRY_TOLERANCE) return "overlap";
    return [addPoint(first.start, scalePoint(r, Math.max(0, Math.min(1, (low + high) / 2))))];
  }
  const t = cross22(offset, s) / denominator;
  const u = cross22(offset, r) / denominator;
  if (!withinUnit(t) || !withinUnit(u)) return [];
  return [addPoint(first.start, scalePoint(r, t))];
}
function lineArcIntersections(line, arc) {
  const direction = subtractPoint(line.end, line.start);
  const offset = subtractPoint(line.start, arc.center);
  const a = dot22(direction, direction);
  const b = 2 * dot22(offset, direction);
  const c = dot22(offset, offset) - arc.radius ** 2;
  const discriminant = b ** 2 - 4 * a * c;
  if (discriminant < -GEOMETRY_TOLERANCE) return [];
  const root = Math.sqrt(Math.max(0, discriminant));
  const values = uniqueNumbers([(-b - root) / (2 * a), (-b + root) / (2 * a)]);
  return values.filter(withinUnit).map((t) => addPoint(line.start, scalePoint(direction, t))).filter((point) => angleOnArc(Math.atan2(point[1] - arc.center[1], point[0] - arc.center[0]), arc, true));
}
function arcArcIntersections(first, second) {
  const offset = subtractPoint(second.center, first.center);
  const centerDistance = Math.hypot(...offset);
  if (centerDistance <= GEOMETRY_TOLERANCE && Math.abs(first.radius - second.radius) <= GEOMETRY_TOLERANCE) {
    for (const firstInterval of arcCoverage(first)) {
      for (const secondInterval of arcCoverage(second)) {
        const overlap = Math.min(firstInterval[1], secondInterval[1]) - Math.max(firstInterval[0], secondInterval[0]);
        if (overlap > GEOMETRY_TOLERANCE) return "overlap";
      }
    }
    return uniquePoints([segmentStart(first), segmentEnd(first), segmentStart(second), segmentEnd(second)]).filter((point) => {
      const angle = Math.atan2(point[1] - first.center[1], point[0] - first.center[0]);
      return angleOnArc(angle, first, true) && angleOnArc(angle, second, true);
    });
  }
  if (centerDistance > first.radius + second.radius + GEOMETRY_TOLERANCE) return [];
  if (centerDistance < Math.abs(first.radius - second.radius) - GEOMETRY_TOLERANCE || centerDistance <= GEOMETRY_TOLERANCE) return [];
  const along = (first.radius ** 2 - second.radius ** 2 + centerDistance ** 2) / (2 * centerDistance);
  const heightSquared = first.radius ** 2 - along ** 2;
  if (heightSquared < -GEOMETRY_TOLERANCE) return [];
  const unit = scalePoint(offset, 1 / centerDistance);
  const base = addPoint(first.center, scalePoint(unit, along));
  const perpendicular = [-unit[1], unit[0]];
  const height = Math.sqrt(Math.max(0, heightSquared));
  return uniquePoints([
    addPoint(base, scalePoint(perpendicular, height)),
    addPoint(base, scalePoint(perpendicular, -height))
  ]).filter((point) => {
    const firstAngle = Math.atan2(point[1] - first.center[1], point[0] - first.center[0]);
    const secondAngle = Math.atan2(point[1] - second.center[1], point[0] - second.center[0]);
    return angleOnArc(firstAngle, first, true) && angleOnArc(secondAngle, second, true);
  });
}
function arcCoverage(segment) {
  const length = Math.abs(segment.sweepRadians);
  if (Math.abs(length - MAX_SWEEP) <= GEOMETRY_TOLERANCE) return [[0, MAX_SWEEP]];
  const start = normalizeAngle(segment.sweepRadians >= 0 ? segment.startRadians : segment.startRadians + segment.sweepRadians);
  const end = start + length;
  return end <= MAX_SWEEP ? [[start, end]] : [[start, MAX_SWEEP], [0, end - MAX_SWEEP]];
}
function isRectangle(loop) {
  if (loop.segments.length !== 4 || loop.segments.some((segment) => segment.kind !== "line")) return false;
  const vectors = loop.segments.map((segment) => subtractPoint(segmentEnd(segment), segmentStart(segment)));
  if (vectors.some((vector) => Math.hypot(...vector) <= GEOMETRY_TOLERANCE)) return false;
  for (let index = 0; index < 4; index += 1) {
    const current = vectors[index];
    const next = vectors[(index + 1) % 4];
    if (Math.abs(dot22(current, next)) > Math.hypot(...current) * Math.hypot(...next) * 1e-9) return false;
  }
  return Math.abs(cross22(vectors[0], vectors[2])) <= Math.hypot(...vectors[0]) * Math.hypot(...vectors[2]) * 1e-9 && Math.abs(cross22(vectors[1], vectors[3])) <= Math.hypot(...vectors[1]) * Math.hypot(...vectors[3]) * 1e-9;
}
function topologySignature(loops) {
  const canonical2 = loops.map(canonicalLoop).sort();
  return (0, import_node_crypto3.createHash)("sha256").update(JSON.stringify(canonical2)).digest("hex");
}
function canonicalLoop(loop) {
  const records = loop.segments.map((segment) => {
    if (segment.kind === "line") return ["line", ...segment.start.map(stableNumber), ...segment.end.map(stableNumber)];
    const fullCircle = Math.abs(Math.abs(segment.sweepRadians) - MAX_SWEEP) <= GEOMETRY_TOLERANCE;
    return [
      "arc",
      ...segment.center.map(stableNumber),
      stableNumber(segment.radius),
      stableNumber(fullCircle ? 0 : normalizeAngle(segment.startRadians)),
      stableNumber(segment.sweepRadians)
    ];
  }).map((record) => JSON.stringify(record));
  const rotations = records.map((_, index) => [...records.slice(index), ...records.slice(0, index)].join("|"));
  return rotations.sort()[0];
}
function stableNumber(value) {
  const stable = Number(value.toPrecision(14));
  return Object.is(stable, -0) ? 0 : stable;
}
function reverseLoop(loop) {
  return { segments: [...loop.segments].reverse().map((segment) => {
    if (segment.kind === "line") return { kind: "line", start: segment.end, end: segment.start };
    return {
      kind: "arc",
      center: segment.center,
      radius: segment.radius,
      startRadians: segment.startRadians + segment.sweepRadians,
      sweepRadians: -segment.sweepRadians
    };
  }) };
}
function segmentStart(segment) {
  return segment.kind === "line" ? segment.start : pointOnArc(segment, segment.startRadians);
}
function segmentEnd(segment) {
  return segment.kind === "line" ? segment.end : pointOnArc(segment, segment.startRadians + segment.sweepRadians);
}
function pointOnArc(segment, angle) {
  return [
    segment.center[0] + segment.radius * Math.cos(angle),
    segment.center[1] + segment.radius * Math.sin(angle)
  ];
}
function angleOnArc(angle, segment, includeEnd) {
  const fraction = arcFraction(angle, segment);
  return fraction !== null && fraction >= -GEOMETRY_TOLERANCE && (includeEnd ? fraction <= 1 + GEOMETRY_TOLERANCE : fraction < 1 - GEOMETRY_TOLERANCE);
}
function arcFraction(angle, segment) {
  if (Math.abs(Math.abs(segment.sweepRadians) - MAX_SWEEP) <= GEOMETRY_TOLERANCE) {
    const directed = segment.sweepRadians > 0 ? normalizeAngle(angle - segment.startRadians) : normalizeAngle(segment.startRadians - angle);
    return directed / MAX_SWEEP;
  }
  let best = null;
  const approximate = (segment.startRadians - angle) / (2 * Math.PI);
  for (let offset = Math.floor(approximate) - 2; offset <= Math.ceil(approximate) + 2; offset += 1) {
    const equivalent = angle + offset * 2 * Math.PI;
    const fraction = (equivalent - segment.startRadians) / segment.sweepRadians;
    if (fraction >= -GEOMETRY_TOLERANCE && fraction <= 1 + GEOMETRY_TOLERANCE) {
      if (best === null || Math.abs(fraction - 0.5) < Math.abs(best - 0.5)) best = fraction;
    }
  }
  return best;
}
function normalizeAngle(value) {
  const normalized = value % (2 * Math.PI);
  return normalized < 0 ? normalized + 2 * Math.PI : normalized;
}
function withinUnit(value) {
  return value >= -GEOMETRY_TOLERANCE && value <= 1 + GEOMETRY_TOLERANCE;
}
function uniqueAngles(values) {
  return uniqueNumbers(values.map(normalizeAngle));
}
function uniqueNumbers(values) {
  return values.filter((value, index) => values.findIndex((candidate) => Math.abs(candidate - value) <= GEOMETRY_TOLERANCE) === index);
}
function uniquePoints(values) {
  return values.filter((value, index) => values.findIndex((candidate) => distance2(candidate, value) <= GEOMETRY_TOLERANCE) === index);
}
function addPoint(left, right) {
  return [left[0] + right[0], left[1] + right[1]];
}
function subtractPoint(left, right) {
  return [left[0] - right[0], left[1] - right[1]];
}
function scalePoint(value, factor) {
  return [value[0] * factor, value[1] * factor];
}
function dot22(left, right) {
  return left[0] * right[0] + left[1] * right[1];
}
function cross22(left, right) {
  return left[0] * right[1] - left[1] * right[0];
}
function distance2(left, right) {
  return Math.hypot(left[0] - right[0], left[1] - right[1]);
}

// work/adapter/src/plasticity/section-geometry.ts
var COINCIDENCE_TOLERANCE_MM = 1e-5;
var ANGULAR_TOLERANCE2 = 1e-9;
async function inspectPlanarSection(runtime, request, sessionId) {
  if (!sessionId) throw new Error("MCP session ID is required");
  const before = await runtime.getState();
  const initialBinding = binding(sessionId, before.documentToken, request, "unavailable");
  if (before.revision !== request.revision) return unsupported2(initialBinding, ["stale-reference"]);
  const stateBodyMatches = before.bodies.filter((body) => body.id === request.bodyId);
  if (stateBodyMatches.length === 0) return unsupported2(initialBinding, ["unknown-body"]);
  if (stateBodyMatches.length > 1) return unsupported2(initialBinding, ["duplicate-body"]);
  const topology = await collectNativeSection(runtime, request.bodyId, request.faceId);
  const reasons = [];
  if (topology.bodyMatchCount === 0) reasons.push("unknown-body");
  else if (topology.bodyMatchCount > 1) reasons.push("duplicate-body");
  if (!topology.solid) reasons.push("non-solid");
  if (topology.checkCodes.length > 0) reasons.push("native-check-failed");
  if (topology.faceMatchCount === 0 || topology.face === null) reasons.push("missing-face");
  else if (topology.faceMatchCount > 1) reasons.push("duplicate-face");
  if (topology.face && !topology.face.planar) reasons.push("nonplanar-face");
  if (reasons.length > 0 || !topology.face) return unsupported2(initialBinding, reasons);
  let frame;
  let loops;
  let localProperties;
  try {
    const integrated = integrateNativeSectionBoundary(topology.face.edges, {
      originMm: topology.face.midpointMm,
      normal: topology.face.normal,
      xDirection: request.xDirection
    });
    frame = { ...integrated.frame, yDirection: normalize3(cross3(integrated.frame.normal, integrated.frame.xDirection)) };
    loops = integrated.loops;
    localProperties = integrated.properties;
  } catch (error) {
    const reason = error instanceof SectionTopologyError ? error.code : "invalid-section-boundary";
    return unsupported2(initialBinding, [reason]);
  }
  const after = await runtime.getState();
  if (after.documentToken !== before.documentToken || after.revision !== before.revision) {
    return unsupported2(initialBinding, ["stale-reference"]);
  }
  const centroidMm = add3(
    frame.originMm,
    add3(scale3(frame.xDirection, localProperties.centroidLocalMm[0]), scale3(frame.yDirection, localProperties.centroidLocalMm[1]))
  );
  const properties = {
    ...localProperties,
    centroidMm,
    source: "native-brep-boundary"
  };
  const verifiedBinding = binding(sessionId, before.documentToken, request, properties.topologySignature);
  return {
    status: "verified",
    binding: verifiedBinding,
    frame: { originMm: frame.originMm, normal: frame.normal, xDirection: frame.xDirection },
    properties,
    loops,
    source: "native-brep-boundary",
    reasons: []
  };
}
function integrateNativeSectionBoundary(edges, frameInput, source = "native-brep-boundary") {
  const frame = makeFrame(frameInput.originMm, frameInput.normal, frameInput.xDirection);
  const loops = reconstructLoops(edges, frame);
  const localProperties = integrateSection(loops);
  const centroidMm = add3(
    frame.originMm,
    add3(scale3(frame.xDirection, localProperties.centroidLocalMm[0]), scale3(frame.yDirection, localProperties.centroidLocalMm[1]))
  );
  return {
    frame: { originMm: frame.originMm, normal: frame.normal, xDirection: frame.xDirection },
    properties: { ...localProperties, centroidMm, source },
    loops
  };
}
async function collectNativeSection(runtime, bodyId, faceId) {
  return await runtime.readNative(nativeFunction`function (args) {
    const mm = value => value * 1000;
    const point = value => [mm(value.x), mm(value.y), mm(value.z)];
    const direction = value => [value.x, value.y, value.z];
    const matches = [];
    for (const [versionId, item] of nativeApi.geo.geometryModel) {
      if (nativeApi.db.lookupStableId(versionId) === args.bodyId) matches.push(item);
    }
    if (matches.length !== 1) {
      return { bodyMatchCount: matches.length, solid: false, checkCodes: [], faceMatchCount: 0, face: null };
    }
    const item = matches[0];
    const model = item.model;
    const faceViews = item.view?.high?.faces;
    const edgeViews = item.view?.high?.edges;
    const faceIndexes = [];
    for (let index = 0; index < (faceViews?.versionIds?.length ?? 0); index += 1) {
      if (String(faceViews.versionIds[index]) === args.faceId) faceIndexes.push(index);
    }
    const base = {
      bodyMatchCount: 1,
      solid: item.view?.constructor?.name === 'Solid',
      checkCodes: typeof model?.Check === 'function' ? Array.from(model.Check(), Number) : [-1],
      faceMatchCount: faceIndexes.length,
    };
    if (faceIndexes.length !== 1 || !model || !edgeViews) return { ...base, face: null };
    const faceView = faceViews.get(faceIndexes[0]);
    const modelFaces = model.GetFaces();
    const faceMatches = [];
    for (let index = 0; index < modelFaces.Size(); index += 1) {
      const candidate = modelFaces.Get(index);
      if (candidate.Id() === faceView.entityId) faceMatches.push(candidate);
    }
    if (faceMatches.length !== 1) return { ...base, faceMatchCount: faceMatches.length, face: null };
    const face = faceMatches[0];
    const edgeIdByEntity = new Map();
    for (let index = 0; index < edgeViews.versionIds.length; index += 1) {
      const view = edgeViews.get(index);
      if (view) edgeIdByEntity.set(view.entityId, String(edgeViews.versionIds[index]));
    }
    const edges = [];
    const nativeEdges = face.GetEdges();
    for (let index = 0; index < nativeEdges.Size(); index += 1) {
      const edge = nativeEdges.Get(index);
      const start = edge.GetPointAndTangent(0);
      const end = edge.GetPointAndTangent(1);
      const vertices = edge.GetVertices();
      const curve = edge.GetCurve();
      let circle;
      if (edge.IsCircle() && typeof curve?.curve?.GetInfo === 'function') {
        const info = curve.curve.GetInfo();
        const basis = info?.basis;
        if (basis?.Location && basis?.Axis && basis?.Ref && Number.isFinite(info?.radius)) {
          circle = {
            centerMm: point(basis.Location),
            axis: direction(basis.Axis),
            reference: direction(basis.Ref),
            radiusMm: mm(info.radius),
          };
        }
      }
      edges.push({
        id: edgeIdByEntity.get(edge.Id()) ?? 'unmapped-edge:' + edge.Id(),
        nativeId: Number(edge.Id()),
        vertexIds: [
          Number.isInteger(Number(vertices.left?.Id?.())) ? Number(vertices.left.Id()) : null,
          Number.isInteger(Number(vertices.right?.Id?.())) ? Number(vertices.right.Id()) : null,
        ],
        isLine: Boolean(edge.IsLine()),
        isCircle: Boolean(edge.IsCircle()),
        startMm: point(start.position),
        endMm: point(end.position),
        startTangent: direction(start.tangent),
        lengthMm: mm(edge.FindLength().length),
        ...(circle === undefined ? {} : { circle }),
      });
    }
    const midpoint = face.FindMidpoint();
    return {
      ...base,
      face: {
        id: args.faceId,
        planar: Boolean(face.IsPlanar()),
        midpointMm: point(midpoint.position),
        normal: direction(midpoint.normal),
        edges,
      },
    };
  }`, [], [{ bodyId, faceId }]);
}
function reconstructLoops(edges, frame) {
  if (edges.length === 0) throw new SectionTopologyError("open-boundary-incidence");
  const prepared = edges.map((edge) => prepareSegment(edge, frame));
  const used = /* @__PURE__ */ new Set();
  const loops = [];
  const incidence = /* @__PURE__ */ new Map();
  for (const [index, edge] of edges.entries()) {
    const [left, right] = edge.vertexIds;
    if (left === null || right === null) {
      if (left !== null || right !== null || !edge.isCircle || distance3(edge.startMm, edge.endMm) > COINCIDENCE_TOLERANCE_MM) {
        throw new SectionTopologyError("open-boundary-incidence");
      }
      loops.push({ segments: [prepared[index]] });
      used.add(index);
      continue;
    }
    incidence.set(left, [...incidence.get(left) ?? [], index]);
    incidence.set(right, [...incidence.get(right) ?? [], index]);
  }
  if ([...incidence.values()].some((indexes) => indexes.length !== 2)) {
    throw new SectionTopologyError("open-boundary-incidence");
  }
  for (let seed = 0; seed < edges.length; seed += 1) {
    if (used.has(seed)) continue;
    const seedVertices = edges[seed].vertexIds;
    if (seedVertices[0] === null || seedVertices[1] === null) continue;
    const startVertex = seedVertices[0];
    let currentVertex = seedVertices[1];
    let currentEdge = seed;
    const segments = [prepared[seed]];
    used.add(seed);
    while (currentVertex !== startVertex) {
      const candidates = (incidence.get(currentVertex) ?? []).filter((index) => index !== currentEdge);
      if (candidates.length !== 1) throw new SectionTopologyError("open-boundary-incidence");
      const nextIndex = candidates[0];
      if (used.has(nextIndex)) throw new SectionTopologyError("open-boundary-incidence");
      const nextEdge = edges[nextIndex];
      const forward = nextEdge.vertexIds[0] === currentVertex;
      if (!forward && nextEdge.vertexIds[1] !== currentVertex) throw new SectionTopologyError("open-boundary-incidence");
      segments.push(forward ? prepared[nextIndex] : reverseSegment(prepared[nextIndex]));
      used.add(nextIndex);
      currentEdge = nextIndex;
      currentVertex = forward ? nextEdge.vertexIds[1] : nextEdge.vertexIds[0];
    }
    loops.push({ segments });
  }
  if (used.size !== edges.length) throw new SectionTopologyError("open-boundary-incidence");
  return loops;
}
function prepareSegment(edge, frame) {
  if (edge.isLine === edge.isCircle) throw new SectionTopologyError(`unsupported-curve:${edge.id}`);
  if (!edge.lengthMm || !Number.isFinite(edge.lengthMm)) throw new SectionTopologyError(`invalid-edge:${edge.id}`);
  if (edge.isLine) {
    return { kind: "line", start: project(edge.startMm, frame), end: project(edge.endMm, frame) };
  }
  const circle = edge.circle;
  if (!circle || !(circle.radiusMm > 0) || ![...circle.centerMm, ...circle.axis, ...circle.reference, circle.radiusMm].every(Number.isFinite)) {
    throw new SectionTopologyError(`invalid-circle:${edge.id}`);
  }
  const axis = normalize3(circle.axis);
  const tangent = normalize3(edge.startTangent);
  const radial = normalize3(subtract3(edge.startMm, circle.centerMm));
  if (!axis || !tangent || !radial || Math.abs(Math.abs(dot32(axis, frame.normal)) - 1) > ANGULAR_TOLERANCE2) {
    throw new SectionTopologyError(`invalid-circle:${edge.id}`);
  }
  const magnitude4 = edge.lengthMm / circle.radiusMm;
  if (!Number.isFinite(magnitude4) || magnitude4 > 2 * Math.PI + ANGULAR_TOLERANCE2) {
    throw new SectionTopologyError(`invalid-circle-sweep:${edge.id}`);
  }
  const startLocal = project(edge.startMm, frame);
  const centerLocal = project(circle.centerMm, frame);
  const startRadians = Math.atan2(startLocal[1] - centerLocal[1], startLocal[0] - centerLocal[0]);
  const positiveTangent = cross3(frame.normal, radial);
  const sign = dot32(tangent, positiveTangent) >= 0 ? 1 : -1;
  const sweepRadians = sign * (Math.abs(magnitude4 - 2 * Math.PI) <= ANGULAR_TOLERANCE2 ? 2 * Math.PI : magnitude4);
  return { kind: "arc", center: centerLocal, radius: circle.radiusMm, startRadians, sweepRadians };
}
function reverseSegment(segment) {
  if (segment.kind === "line") return { kind: "line", start: segment.end, end: segment.start };
  return {
    kind: "arc",
    center: segment.center,
    radius: segment.radius,
    startRadians: segment.startRadians + segment.sweepRadians,
    sweepRadians: -segment.sweepRadians
  };
}
function makeFrame(originMm, normal, xDirection) {
  if (![...originMm, ...normal, ...xDirection].every(Number.isFinite)) throw new SectionTopologyError("invalid-frame");
  const n = normalize3(normal);
  if (!n) throw new SectionTopologyError("invalid-frame");
  const x = normalize3(subtract3(xDirection, scale3(n, dot32(xDirection, n))));
  if (!x) throw new SectionTopologyError("invalid-frame");
  const y = normalize3(cross3(n, x));
  if (!y) throw new SectionTopologyError("invalid-frame");
  return { originMm: [...originMm], normal: n, xDirection: x, yDirection: y };
}
function project(point, frame) {
  const relative = subtract3(point, frame.originMm);
  const offPlane = dot32(relative, frame.normal);
  if (Math.abs(offPlane) > COINCIDENCE_TOLERANCE_MM) throw new SectionTopologyError("nonplanar-boundary");
  return [dot32(relative, frame.xDirection), dot32(relative, frame.yDirection)];
}
function binding(sessionId, documentToken, request, topologySignature2) {
  return {
    sessionId,
    documentToken,
    revision: request.revision,
    bodyId: request.bodyId,
    faceId: request.faceId,
    topologySignature: topologySignature2
  };
}
function unsupported2(bindingValue, reasons) {
  return {
    status: "unsupported",
    binding: bindingValue,
    source: "native-brep-boundary",
    reasons: [...new Set(reasons)]
  };
}
var SectionTopologyError = class extends Error {
  code;
  constructor(code) {
    super(code);
    this.code = code;
  }
};
function normalize3(value) {
  const length = Math.hypot(...value);
  return Number.isFinite(length) && length > ANGULAR_TOLERANCE2 ? scale3(value, 1 / length) : null;
}
function add3(left, right) {
  return [left[0] + right[0], left[1] + right[1], left[2] + right[2]];
}
function subtract3(left, right) {
  return [left[0] - right[0], left[1] - right[1], left[2] - right[2]];
}
function scale3(value, factor) {
  return [value[0] * factor, value[1] * factor, value[2] * factor];
}
function dot32(left, right) {
  return left[0] * right[0] + left[1] * right[1] + left[2] * right[2];
}
function cross3(left, right) {
  return [
    left[1] * right[2] - left[2] * right[1],
    left[2] * right[0] - left[0] * right[2],
    left[0] * right[1] - left[1] * right[0]
  ];
}
function distance3(left, right) {
  return Math.hypot(left[0] - right[0], left[1] - right[1], left[2] - right[2]);
}

// work/adapter/src/plasticity/arbitrary-section.ts
var VECTOR_TOLERANCE = 1e-9;
var nextTemporaryVersionId = 2147000001;
async function inspectArbitrarySection(runtime, request, sessionId) {
  if (!sessionId) throw new Error("MCP session ID is required");
  const normalizedPlane = normalizeFrame(request.plane);
  const before = await runtime.getState();
  const initialBinding = binding2(sessionId, before.documentToken, request, normalizedPlane ?? request.plane, "unavailable");
  if (before.revision !== request.revision) return unsupported3({ ...initialBinding, revision: before.revision }, ["stale-reference"]);
  if (!normalizedPlane) return unsupported3(initialBinding, ["invalid-frame"]);
  const matches = before.bodies.filter((body2) => body2.id === request.bodyId);
  if (matches.length === 0) return unsupported3(initialBinding, ["unknown-body"]);
  if (matches.length > 1) return unsupported3(initialBinding, ["duplicate-body"]);
  const body = matches[0];
  if (!body.boundsMm) return unsupported3(initialBinding, ["body-bounds-unavailable"]);
  const sheet = sheetForBounds(body.boundsMm, normalizedPlane);
  const temporaryIds = allocateTemporaryIds();
  const topology = await collectNativeArbitrarySection(runtime, request.bodyId, normalizedPlane, sheet, temporaryIds);
  const after = await runtime.getState();
  if (!samePersistentState(before, after)) {
    return unsupported3({ ...initialBinding, documentToken: after.documentToken, revision: after.revision }, ["document-changed-during-section"]);
  }
  const reasons = [];
  if (topology.bodyMatchCount === 0) reasons.push("unknown-body");
  else if (topology.bodyMatchCount > 1) reasons.push("duplicate-body");
  if (!topology.solid) reasons.push("non-solid");
  if (topology.checkCodes.length > 0) reasons.push("native-check-failed");
  if (topology.cutBodyCount === 0 || topology.cutFaceCount === 0 || topology.edges.length === 0) reasons.push("no-section");
  if (reasons.length > 0) return unsupported3(initialBinding, reasons);
  try {
    const integrated = integrateNativeSectionBoundary(
      topology.edges,
      normalizedPlane,
      "native-brep-temporary-section"
    );
    return {
      status: "verified",
      binding: binding2(
        sessionId,
        before.documentToken,
        request,
        integrated.frame,
        integrated.properties.topologySignature
      ),
      frame: integrated.frame,
      properties: integrated.properties,
      loops: integrated.loops,
      source: "native-brep-temporary-section",
      reasons: []
    };
  } catch {
    return unsupported3(initialBinding, ["invalid-section-boundary"]);
  }
}
async function collectNativeArbitrarySection(runtime, bodyId, plane, sheet, temporaryIds) {
  return await runtime.readNative(nativeFunction`async function (CutFactory, kernel_Sheet, kernel_Solid, cplane2basis, Vector3, args) {
    const mm = value => value * 1000;
    const point = value => [mm(value.x), mm(value.y), mm(value.z)];
    const direction = value => [value.x, value.y, value.z];
    const dot = (left, right) => left[0] * right[0] + left[1] * right[1] + left[2] * right[2];
    const matches = [];
    for (const [versionId, item] of nativeApi.geo.geometryModel) {
      if (nativeApi.db.lookupStableId(versionId) === args.bodyId) matches.push(item);
    }
    if (matches.length !== 1) {
      return { bodyMatchCount: matches.length, solid: false, checkCodes: [], cutBodyCount: 0, cutFaceCount: 0, edges: [] };
    }
    const item = matches[0];
    const model = item.model;
    const solid = item.view?.constructor?.name === 'Solid';
    const checkCodes = typeof model?.Check === 'function' ? Array.from(model.Check(), Number) : [-1];
    if (!solid || checkCodes.length > 0) {
      return { bodyMatchCount: 1, solid, checkCodes, cutBodyCount: 0, cutFaceCount: 0, edges: [] };
    }

    const normal = args.plane.normal;
    const x = args.plane.xDirection;
    const y = [
      normal[1] * x[2] - normal[2] * x[1],
      normal[2] * x[0] - normal[0] * x[2],
      normal[0] * x[1] - normal[1] * x[0],
    ];
    const p = args.sheet.originMm.map(value => value / 1000);
    const basis = cplane2basis({
      p: new Vector3(...p),
      n: new Vector3(...normal),
      x: new Vector3(...x),
      y: new Vector3(...y),
    });
    const temporary = nativeApi.geo.makeTemporary();
    Object.defineProperty(temporary, 'primaryPartition', { value: nativeApi.geo.primaryPartition });
    const temporaryDatabase = Object.create(this.db);
    Object.defineProperty(temporaryDatabase, 'geo', { value: temporary });
    const temporaryEditor = Object.create(this);
    Object.defineProperties(temporaryEditor, {
      geo: { value: temporary },
      db: { value: temporaryDatabase },
    });
    if (this.db.editor === this) Object.defineProperty(temporaryDatabase, 'editor', { value: temporaryEditor });
    let targetCopy;
    let sheetBody;
    let factory;
    let targetView;
    let sheetView;
    let primaryFailure;
    try {
      targetCopy = model.Clone();
      sheetBody = kernel_Sheet.CreateRectangle(args.sheet.extentM, args.sheet.extentM, basis);
      const usedVersions = new Set((temporary.read?.geometryModel ?? temporary.geometryModel).keys());
      let targetVersionId = args.temporaryIds.targetVersionId;
      let targetStableId = args.temporaryIds.targetStableId;
      let sheetVersionId = args.temporaryIds.sheetVersionId;
      let sheetStableId = args.temporaryIds.sheetStableId;
      while (usedVersions.has(targetVersionId) || temporary.hasStableId(targetStableId) ||
        usedVersions.has(sheetVersionId) || temporary.hasStableId(sheetStableId)) {
        targetVersionId -= 4;
        targetStableId -= 4;
        sheetVersionId -= 4;
        sheetStableId -= 4;
      }
      const targetJob = nativeApi.temporaryModelData(targetCopy, targetVersionId, targetStableId);
      const sheetJob = nativeApi.temporaryModelData(sheetBody, sheetVersionId, sheetStableId);
      const views = await this.views.build([targetJob, sheetJob], 'real');
      targetView = views[0];
      sheetView = views[1];
      await nativeApi.addTemporaryItem(temporary, targetJob, targetView);
      await nativeApi.addTemporaryItem(temporary, sheetJob, sheetView);
      const cutterFace = sheetView?.high?.faces?.get(0);
      if (!cutterFace) throw new Error('Temporary Sheet face was not built');
      factory = new CutFactory(temporaryEditor);
      nativeApi.configureSectionCut(factory, targetView, cutterFace);
      const calculated = await factory.calculate(factory.partition);
      const results = Array.isArray(calculated) ? calculated : [calculated].filter(Boolean);
      const positiveFaces = [];
      const negativeFaces = [];
      const planeOriginM = args.plane.originMm.map(value => value / 1000);
      for (const result of results) {
        const faces = result?.GetFaces?.();
        if (!faces) continue;
        for (let faceIndex = 0; faceIndex < faces.Size(); faceIndex += 1) {
          const face = faces.Get(faceIndex);
          if (!face.IsPlanar()) continue;
          const midpoint = face.FindMidpoint();
          const position = [midpoint.position.x, midpoint.position.y, midpoint.position.z];
          const faceNormal = [midpoint.normal.x, midpoint.normal.y, midpoint.normal.z];
          const offset = [position[0] - planeOriginM[0], position[1] - planeOriginM[1], position[2] - planeOriginM[2]];
          const alignment = dot(faceNormal, normal);
          if (Math.abs(dot(offset, normal)) > 1e-8 || Math.abs(Math.abs(alignment) - 1) > 1e-7) continue;
          (alignment >= 0 ? positiveFaces : negativeFaces).push(face);
        }
      }
      const sectionFaces = positiveFaces.length > 0 ? positiveFaces : negativeFaces;
      const edges = [];
      for (const face of sectionFaces) {
        const nativeEdges = face.GetEdges();
        for (let edgeIndex = 0; edgeIndex < nativeEdges.Size(); edgeIndex += 1) {
          const edge = nativeEdges.Get(edgeIndex);
          const start = edge.GetPointAndTangent(0);
          const end = edge.GetPointAndTangent(1);
          const vertices = edge.GetVertices();
          const curve = edge.GetCurve();
          let circle;
          if (edge.IsCircle() && typeof curve?.curve?.GetInfo === 'function') {
            const info = curve.curve.GetInfo();
            const circleBasis = info?.basis;
            if (circleBasis?.Location && circleBasis?.Axis && circleBasis?.Ref && Number.isFinite(info?.radius)) {
              circle = {
                centerMm: point(circleBasis.Location),
                axis: direction(circleBasis.Axis),
                reference: direction(circleBasis.Ref),
                radiusMm: mm(info.radius),
              };
            }
          }
          const left = Number(vertices.left?.Id?.());
          const right = Number(vertices.right?.Id?.());
          edges.push({
            id: 'cut:' + face.Id() + ':' + edge.Id(),
            nativeId: Number(edge.Id()),
            vertexIds: [Number.isInteger(left) ? left : null, Number.isInteger(right) ? right : null],
            isLine: Boolean(edge.IsLine()),
            isCircle: Boolean(edge.IsCircle()),
            startMm: point(start.position),
            endMm: point(end.position),
            startTangent: direction(start.tangent),
            lengthMm: mm(edge.FindLength().length),
            ...(circle === undefined ? {} : { circle }),
          });
        }
      }
      return {
        bodyMatchCount: 1,
        solid: true,
        checkCodes,
        cutBodyCount: results.length,
        cutFaceCount: sectionFaces.length,
        edges,
      };
    } catch (error) {
      primaryFailure = error;
      throw error;
    } finally {
      let cleanupFailure;
      try { if (factory) await factory.cancel(); } catch (error) { cleanupFailure = error; }
      try { if (sheetView) await temporary.removeItem(sheetView, 'user'); } catch (error) { cleanupFailure ??= error; }
      try { if (targetView) await temporary.removeItem(targetView, 'user'); } catch (error) { cleanupFailure ??= error; }
      try { if (sheetBody) kernel_Sheet.Remove([sheetBody.Id()]); } catch (error) { cleanupFailure ??= error; }
      try { if (targetCopy) kernel_Solid.Remove([targetCopy.Id()]); } catch (error) { cleanupFailure ??= error; }
      if (!primaryFailure && cleanupFailure) throw cleanupFailure;
    }
  }`, ["CutFactory", "kernel_Sheet", "kernel_Solid", "cplane2basis", "Vector3"], [{ bodyId, plane, sheet, temporaryIds }]);
}
function allocateTemporaryIds() {
  if (nextTemporaryVersionId < 1500000001) nextTemporaryVersionId = 2147000001;
  const targetVersionId = nextTemporaryVersionId;
  nextTemporaryVersionId -= 4;
  return {
    targetVersionId,
    targetStableId: targetVersionId - 1,
    sheetVersionId: targetVersionId - 2,
    sheetStableId: targetVersionId - 3
  };
}
function normalizeFrame(frame) {
  if (![...frame.originMm, ...frame.normal, ...frame.xDirection].every(Number.isFinite)) return null;
  const normal = normalize4(frame.normal);
  if (!normal) return null;
  const projected = subtract2(frame.xDirection, scale2(normal, dot4(frame.xDirection, normal)));
  const xDirection = normalize4(projected);
  if (!xDirection) return null;
  return { originMm: [...frame.originMm], normal, xDirection };
}
function sheetForBounds(bounds, plane) {
  const center = bounds.min.map((value, index) => (value + bounds.max[index]) / 2);
  const projectedCenter = subtract2(center, scale2(plane.normal, dot4(subtract2(center, plane.originMm), plane.normal)));
  const diagonalMm = Math.hypot(...bounds.min.map((value, index) => bounds.max[index] - value));
  const extentMm = Math.max(1, diagonalMm * 4);
  const yDirection = cross4(plane.normal, plane.xDirection);
  const originMm = subtract2(
    subtract2(projectedCenter, scale2(plane.xDirection, extentMm / 2)),
    scale2(yDirection, extentMm / 2)
  );
  return { originMm, extentM: extentMm / 1e3 };
}
function samePersistentState(before, after) {
  return before.documentToken === after.documentToken && before.revision === after.revision && before.undoDepth === after.undoDepth && before.redoDepth === after.redoDepth && bodyIdentity(before) === bodyIdentity(after);
}
function bodyIdentity(state) {
  return JSON.stringify([...state.bodies].sort((left, right) => left.id - right.id));
}
function binding2(sessionId, documentToken, request, plane, topologySignature2) {
  return {
    sessionId,
    documentToken,
    revision: request.revision,
    bodyId: request.bodyId,
    plane,
    topologySignature: topologySignature2
  };
}
function unsupported3(bindingValue, reasons) {
  return {
    status: "unsupported",
    binding: bindingValue,
    source: "native-brep-temporary-section",
    reasons: [...new Set(reasons)]
  };
}
function normalize4(value) {
  const length = Math.hypot(...value);
  return Number.isFinite(length) && length > VECTOR_TOLERANCE ? scale2(value, 1 / length) : null;
}
function subtract2(left, right) {
  return [left[0] - right[0], left[1] - right[1], left[2] - right[2]];
}
function scale2(value, factor) {
  return [value[0] * factor, value[1] * factor, value[2] * factor];
}
function dot4(left, right) {
  return left[0] * right[0] + left[1] * right[1] + left[2] * right[2];
}
function cross4(left, right) {
  return [
    left[1] * right[2] - left[2] * right[1],
    left[2] * right[0] - left[0] * right[2],
    left[0] * right[1] - left[1] * right[0]
  ];
}

// work/adapter/src/plasticity/interference.ts
var MAX_PAIRS = 256;
var nextTemporaryVersionId2 = 2146000001;
async function checkBodyInterference(runtime, pairs, revision, sessionId) {
  if (!sessionId) throw new Error("MCP session ID is required");
  if (pairs.length === 0) throw new Error("At least one body pair is required");
  if (pairs.length > MAX_PAIRS) throw new Error(`At most ${MAX_PAIRS} body pairs can be checked at once`);
  const before = await runtime.getState();
  if (before.revision !== revision) throw new Error(`Stale revision: expected ${before.revision}, received ${revision}`);
  validatePairs(before, pairs);
  const temporaryIds = pairs.map(() => allocateTemporaryIds2());
  const native = await collectNativeIntersections(runtime, pairs, temporaryIds);
  const after = await runtime.getState();
  if (!samePersistentState2(before, after)) {
    return evidence(sessionId, before, pairs.map((pair2) => ({
      ...pair2,
      status: "unsupported",
      reasons: ["document-changed-during-interference-check"]
    })));
  }
  if (native.length !== pairs.length) {
    return evidence(sessionId, before, pairs.map((pair2) => ({
      ...pair2,
      status: "unsupported",
      reasons: ["native-result-count-mismatch"]
    })));
  }
  return evidence(sessionId, before, pairs.map((pair2, index) => interpret(pair2, native[index])));
}
async function collectNativeIntersections(runtime, pairs, temporaryIds) {
  return await runtime.readNative(nativeFunction`async function (BooleanFactory, kernel_Solid, args) {
    const mm = value => value * 1000;
    const point = value => [mm(value.x), mm(value.y), mm(value.z)];
    const findModel = id => {
      const matches = [];
      for (const [versionId, item] of nativeApi.geo.geometryModel) {
        if (nativeApi.db.lookupStableId(versionId) === id) matches.push(item);
      }
      if (matches.length !== 1 || matches[0].view?.constructor?.name !== 'Solid') {
        throw new Error('Requested current Solid is unavailable');
      }
      return matches[0].model;
    };
    const inspectPair = async (pair, ids) => {
      const temporary = nativeApi.geo.makeTemporary();
      Object.defineProperty(temporary, 'primaryPartition', { value: nativeApi.geo.primaryPartition });
      const temporaryDatabase = Object.create(this.db);
      Object.defineProperty(temporaryDatabase, 'geo', { value: temporary });
      const temporaryEditor = Object.create(this);
      Object.defineProperties(temporaryEditor, {
        geo: { value: temporary },
        db: { value: temporaryDatabase },
      });
      let firstCopy;
      let secondCopy;
      let firstView;
      let secondView;
      let factory;
      let output;
      let cleanupFailed = false;
      try {
        firstCopy = findModel(pair.firstBodyId).Clone();
        secondCopy = findModel(pair.secondBodyId).Clone();
        const models = temporary.read?.geometryModel ?? temporary.geometryModel;
        const usedVersions = new Set(models.keys());
        while (usedVersions.has(ids.firstVersionId) || temporary.hasStableId(ids.firstStableId) ||
          usedVersions.has(ids.secondVersionId) || temporary.hasStableId(ids.secondStableId)) {
          ids.firstVersionId -= 4;
          ids.firstStableId -= 4;
          ids.secondVersionId -= 4;
          ids.secondStableId -= 4;
        }
        const firstJob = nativeApi.temporaryModelData(firstCopy, ids.firstVersionId, ids.firstStableId);
        const secondJob = nativeApi.temporaryModelData(secondCopy, ids.secondVersionId, ids.secondStableId);
        const views = await this.views.build([
          firstJob, secondJob,
        ], 'real');
        firstView = views[0];
        secondView = views[1];
        await nativeApi.addTemporaryItem(temporary, firstJob, firstView);
        await nativeApi.addTemporaryItem(temporary, secondJob, secondView);
        factory = new BooleanFactory(temporaryEditor);
        factory.targets = [firstView];
        factory.tools = [secondView];
        factory.operationType = 15901;
        factory.keepTools = false;
        try {
          const calculation = await nativeApi.calculateBoolean(factory, kernel_Solid);
          const results = calculation.bodies;
          const intersectionBodies = results.map(body => {
            const box = body?.FindBox?.();
            return {
              type: String(body?.constructor?.name ?? 'Unknown'),
              faceCount: Number(body?.GetFaces?.().Size?.() ?? -1),
              boundsMm: box ? { min: point(box.min), max: point(box.max) } : null,
              nativeCheckCodes: Array.from(body?.Check?.() ?? [-1], Number),
            };
          });
          output = calculation.noEffect
            ? { ...pair, outcome: 'no-effect', error: 'Operation has no effect' }
            : { ...pair, outcome: 'intersection', intersectionBodies };
        } catch (error) {
          const message = String(error?.message ?? error);
          output = /Operation has no effect/i.test(message)
            ? { ...pair, outcome: 'no-effect', error: 'Operation has no effect' }
            : { ...pair, outcome: 'error', error: message.slice(0, 240) };
        }
      } catch (error) {
        output = { ...pair, outcome: 'error', error: String(error?.message ?? error).slice(0, 240) };
      } finally {
        try { if (factory) await factory.cancel(); } catch { cleanupFailed = true; }
        try {
          if (secondView && (temporary.read?.geometryModel ?? temporary.geometryModel).has(ids.secondVersionId)) await temporary.removeItem(secondView, 'user');
        } catch { cleanupFailed = true; }
        try {
          if (firstView && (temporary.read?.geometryModel ?? temporary.geometryModel).has(ids.firstVersionId)) await temporary.removeItem(firstView, 'user');
        } catch { cleanupFailed = true; }
        try {
          if (typeof kernel_Solid.Exists !== 'function') throw new Error('Solid existence check is unavailable');
          const idsToRemove = [firstCopy, secondCopy].filter(Boolean).map(body => body.Id()).filter(id => kernel_Solid.Exists(id));
          if (idsToRemove.length > 0) kernel_Solid.Remove(idsToRemove);
        } catch { cleanupFailed = true; }
      }
      return cleanupFailed ? { ...pair, outcome: 'error', error: 'Temporary native cleanup failed' } : output;
    };
    const results = [];
    for (let index = 0; index < args.pairs.length; index += 1) {
      results.push(await inspectPair(args.pairs[index], args.temporaryIds[index]));
    }
    return results;
  }`, ["BooleanFactory", "kernel_Solid"], [{ pairs, temporaryIds }]);
}
function validatePairs(state, pairs) {
  const bodies = new Map(state.bodies.map((body) => [body.id, body]));
  const seen = /* @__PURE__ */ new Set();
  for (const pair2 of pairs) {
    if (!Number.isInteger(pair2.firstBodyId) || pair2.firstBodyId <= 0 || !Number.isInteger(pair2.secondBodyId) || pair2.secondBodyId <= 0) {
      throw new Error("Interference body IDs must be positive integers");
    }
    if (pair2.firstBodyId === pair2.secondBodyId) throw new Error("An interference pair must contain two different bodies");
    const key = [pair2.firstBodyId, pair2.secondBodyId].sort((left, right) => left - right).join(":");
    if (seen.has(key)) throw new Error(`Duplicate unordered interference pair: ${key}`);
    seen.add(key);
    const first = bodies.get(pair2.firstBodyId);
    const second = bodies.get(pair2.secondBodyId);
    if (!first || !second) throw new Error(`Unknown current body in interference pair: ${key}`);
    if (first.type !== "Solid" || second.type !== "Solid") throw new Error(`Interference checks require two Solid bodies: ${key}`);
  }
}
function interpret(pair2, native) {
  if (native.firstBodyId !== pair2.firstBodyId || native.secondBodyId !== pair2.secondBodyId) {
    return { ...pair2, status: "unsupported", reasons: ["native-pair-mismatch"] };
  }
  if (native.outcome === "no-effect") {
    return { ...pair2, status: "no-volumetric-interference", reasons: ["native-intersection-has-no-volume"] };
  }
  if (native.outcome !== "intersection") {
    return { ...pair2, status: "unsupported", reasons: ["native-intersection-failed"] };
  }
  const bodies = native.intersectionBodies ?? [];
  if (bodies.length === 0) return { ...pair2, status: "unsupported", reasons: ["empty-native-intersection-result"] };
  if (bodies.some((body) => body.type !== "SolidBody" || body.faceCount <= 0 || !validBounds(body.boundsMm))) {
    return { ...pair2, status: "unsupported", reasons: ["invalid-native-intersection-result"] };
  }
  if (bodies.some((body) => body.nativeCheckCodes.length > 0)) {
    return { ...pair2, status: "unsupported", reasons: ["native-check-failed"] };
  }
  return { ...pair2, status: "interfere", intersectionBodies: bodies, reasons: [] };
}
function validBounds(bounds) {
  return Boolean(bounds) && [...bounds.min, ...bounds.max].every(Number.isFinite) && bounds.min.every((value, index) => value <= bounds.max[index]);
}
function evidence(sessionId, state, pairs) {
  return {
    sessionId,
    documentToken: state.documentToken,
    revision: state.revision,
    source: "native-brep-temporary-intersection",
    pairs
  };
}
function allocateTemporaryIds2() {
  if (nextTemporaryVersionId2 < 1500000001) nextTemporaryVersionId2 = 2146000001;
  const firstVersionId = nextTemporaryVersionId2;
  nextTemporaryVersionId2 -= 4;
  return {
    firstVersionId,
    firstStableId: firstVersionId - 1,
    secondVersionId: firstVersionId - 2,
    secondStableId: firstVersionId - 3
  };
}
function samePersistentState2(before, after) {
  return before.documentToken === after.documentToken && before.revision === after.revision && before.undoDepth === after.undoDepth && before.redoDepth === after.redoDepth && bodyIdentity2(before) === bodyIdentity2(after);
}
function bodyIdentity2(state) {
  return JSON.stringify([...state.bodies].sort((left, right) => left.id - right.id).map((body) => ({
    id: body.id,
    versionId: body.versionId,
    type: body.type,
    name: body.name,
    materialId: body.materialId ?? null,
    visible: body.visible ?? null,
    hidden: body.hidden ?? null,
    locked: body.locked ?? null,
    faceIds: [...body.faceIds].sort(),
    edgeIds: [...body.edgeIds].sort()
  })));
}

// work/adapter/src/plasticity/solid-properties.ts
var MAX_SOLIDS = 256;
async function measureSolidProperties(runtime, ids, revision, sessionId) {
  if (!sessionId) throw new Error("MCP session ID is required");
  if (ids.length === 0) throw new Error("At least one Solid body ID is required");
  if (ids.length > MAX_SOLIDS) throw new Error(`At most ${MAX_SOLIDS} Solid bodies can be measured at once`);
  if (ids.some((id) => !Number.isInteger(id) || id <= 0)) throw new Error("Solid body IDs must be positive integers");
  if (new Set(ids).size !== ids.length) throw new Error("Solid body IDs must be unique");
  const before = await runtime.getState();
  if (before.revision !== revision) throw new Error(`Stale revision: expected ${before.revision}, received ${revision}`);
  const requested = validateCurrentSolids(before, ids);
  const native = await collectNativeProperties(runtime, ids);
  const after = await runtime.getState();
  if (!samePersistentState3(before, after)) throw new Error("Plasticity document changed during exact solid-property measurement");
  if (native.length !== ids.length) throw new Error("Native solid-property result count does not match the request");
  const bodies = native.map((result, index) => {
    const id = ids[index];
    const body = requested.get(id);
    validateNativeResult(result, body.id, body.versionId);
    return {
      id,
      versionId: body.versionId,
      name: body.name,
      volumeMm3: result.volumeM3 * 1e9,
      surfaceAreaMm2: result.surfaceAreaM2 * 1e6,
      volumeCentroidMm: result.centroidM.map((value) => value * 1e3),
      nativeCheckCodes: result.nativeCheckCodes
    };
  });
  const volumeMm3 = bodies.reduce((sum, body) => sum + body.volumeMm3, 0);
  const surfaceAreaMm2 = bodies.reduce((sum, body) => sum + body.surfaceAreaMm2, 0);
  const volumeWeightedCentroidMm = [0, 1, 2].map(
    (axis) => bodies.reduce((sum, body) => sum + body.volumeMm3 * body.volumeCentroidMm[axis], 0) / volumeMm3
  );
  return {
    sessionId,
    documentToken: before.documentToken,
    revision: before.revision,
    source: "native-brep-mass-properties",
    bodies,
    totals: { volumeMm3, surfaceAreaMm2, volumeWeightedCentroidMm }
  };
}
async function collectNativeProperties(runtime, ids) {
  return await runtime.readNative(nativeFunction`function (pk_default, args) {
    // The body collection's own centroid is the centre of its bounding box;
    // the kernel's Eval.MassProperties answers the centre of volume.
    const evaluator = new pk_default.a.Eval(pk_default.a.Context.Get());
    const find = id => {
      const matches = [];
      for (const [versionId, item] of nativeApi.geo.geometryModel) {
        if (nativeApi.db.lookupStableId(versionId) === id) matches.push({ versionId, item });
      }
      if (matches.length !== 1 || matches[0].item?.view?.constructor?.name !== 'Solid') {
        throw new Error('Requested current Solid is unavailable: ' + id);
      }
      return matches[0];
    };
    return args.ids.map(id => {
      const { versionId, item } = find(id);
      const collection = nativeApi.db.lookupBodyCollection([versionId]);
      if (collection.Size() !== 1) throw new Error('Expected exactly one native Solid collection member: ' + id);
      const properties = collection.EvaluateMassProperties();
      const amounts = Array.from(properties?.amounts ?? [], Number);
      const peripheries = Array.from(properties?.peripheries ?? [], Number);
      if (amounts.length !== 1 || peripheries.length !== 1) {
        throw new Error('Unexpected native mass-property result shape: ' + id);
      }
      const mass = evaluator.MassProperties(Int32Array.of(item.model.Id()), Float64Array.of(1));
      const centroid = Array.from(mass?.centroids ?? [], Number);
      const errors = Array.from(mass?.errors ?? [], Number);
      if (mass?.ok !== 1 || errors.some(code => code !== 0) || centroid.length !== 3) {
        throw new Error('Native volume centroid evaluation failed: ' + id);
      }
      return {
        id,
        versionId: Number(versionId),
        volumeM3: amounts[0],
        surfaceAreaM2: peripheries[0],
        centroidM: centroid,
        nativeCheckCodes: Array.from(item.model.Check(), Number),
      };
    });
  }`, ["pk_default"], [{ ids }]);
}
function validateCurrentSolids(state, ids) {
  const bodies = new Map(state.bodies.map((body) => [body.id, body]));
  const requested = /* @__PURE__ */ new Map();
  for (const id of ids) {
    const body = bodies.get(id);
    if (!body) throw new Error(`Unknown current body ID: ${id}`);
    if (body.type !== "Solid") throw new Error(`Exact volume requires a Solid body: ${id}`);
    requested.set(id, body);
  }
  return requested;
}
function validateNativeResult(result, id, versionId) {
  if (result.id !== id || result.versionId !== versionId) throw new Error(`Native solid-property identity mismatch for body ${id}`);
  if (!Number.isFinite(result.volumeM3) || result.volumeM3 <= 0) throw new Error(`Invalid native volume for body ${id}`);
  if (!Number.isFinite(result.surfaceAreaM2) || result.surfaceAreaM2 <= 0) throw new Error(`Invalid native surface area for body ${id}`);
  if (result.centroidM.length !== 3 || !result.centroidM.every(Number.isFinite)) throw new Error(`Invalid native volume centroid for body ${id}`);
  if (!Array.isArray(result.nativeCheckCodes) || result.nativeCheckCodes.some((code) => !Number.isInteger(code))) {
    throw new Error(`Invalid native body-check result for body ${id}`);
  }
  if (result.nativeCheckCodes.length > 0) throw new Error(`Native body check failed for body ${id}`);
}
function samePersistentState3(before, after) {
  return before.documentToken === after.documentToken && before.revision === after.revision && before.undoDepth === after.undoDepth && before.redoDepth === after.redoDepth && JSON.stringify([...before.bodies].sort((left, right) => left.id - right.id)) === JSON.stringify([...after.bodies].sort((left, right) => left.id - right.id));
}

// work/adapter/src/plasticity/face-properties.ts
var MAX_FACES = 256;
async function measureFaceProperties(runtime, faces, revision, sessionId) {
  if (!sessionId) throw new Error("MCP session ID is required");
  if (faces.length === 0) throw new Error("At least one face is required");
  if (faces.length > MAX_FACES) throw new Error(`At most ${MAX_FACES} faces can be measured at once`);
  const keys = faces.map(({ bodyId, faceId }) => `${bodyId}:${faceId}`);
  if (new Set(keys).size !== keys.length) throw new Error("Face references must be unique");
  const before = await runtime.getState();
  if (before.revision !== revision) throw new Error(`Stale revision: expected ${before.revision}, received ${revision}`);
  const current = validateCurrentFaces(before, faces);
  const native = await collectNativeProperties2(runtime, faces);
  const after = await runtime.getState();
  if (!samePersistentState4(before, after)) throw new Error("Plasticity document changed during exact face-property measurement");
  if (native.length !== faces.length) throw new Error("Native face-property result count does not match the request");
  const measured = native.map((result, index) => {
    const reference = faces[index];
    const body = current.get(reference.bodyId);
    validateNativeResult2(result, reference, body.versionId);
    return {
      face: reference,
      bodyVersionId: body.versionId,
      bodyName: body.name,
      entityId: result.entityId,
      surfaceType: result.surfaceType,
      planar: result.planar,
      areaMm2: result.areaM2 * 1e6,
      boundaryLengthMm: result.boundaryLengthM * 1e3,
      areaCentroidMm: result.areaCentroidM.map((value) => value * 1e3),
      loopCount: result.loopCount,
      innerLoopCount: result.innerLoopCount,
      nativeCheckCodes: result.nativeCheckCodes
    };
  });
  const areaMm2 = measured.reduce((sum, face) => sum + face.areaMm2, 0);
  const summedBoundaryLengthMm = measured.reduce((sum, face) => sum + face.boundaryLengthMm, 0);
  const areaWeightedCentroidMm = [0, 1, 2].map(
    (axis) => measured.reduce((sum, face) => sum + face.areaMm2 * face.areaCentroidMm[axis], 0) / areaMm2
  );
  return {
    sessionId,
    documentToken: before.documentToken,
    revision: before.revision,
    source: "native-brep-face-mass-properties",
    faces: measured,
    totals: { areaMm2, summedBoundaryLengthMm, areaWeightedCentroidMm },
    limitation: "Summed boundary length counts every selected face boundary independently; shared edges are counted once for each selected face that uses them. Native inner-loop counts describe carrier topology; periodic curved faces can classify all their loops as inner."
  };
}
async function collectNativeProperties2(runtime, faces) {
  return await runtime.readNative(nativeFunction`function (pk_default, args) {
    // The face collection's own centroid is the centre of its bounding box;
    // the kernel's Eval.MassProperties answers the centre of area.
    const evaluator = new pk_default.a.Eval(pk_default.a.Context.Get());
    const find = reference => {
      const matches = [];
      for (const [versionId, item] of nativeApi.geo.geometryModel) {
        if (nativeApi.db.lookupStableId(versionId) === reference.bodyId) matches.push({ versionId, item });
      }
      if (matches.length !== 1 || !['Solid', 'Sheet'].includes(matches[0].item?.view?.constructor?.name)) {
        throw new Error('Requested current Solid or Sheet is unavailable: ' + reference.bodyId);
      }
      return matches[0];
    };
    return args.faces.map(reference => {
      const { versionId, item } = find(reference);
      const faceViews = item.view.high.faces;
      const viewIndex = faceViews.versionIds.indexOf(reference.faceId);
      if (viewIndex < 0) throw new Error('Requested current face is unavailable: ' + reference.bodyId + ':' + reference.faceId);
      const entityId = Number(faceViews.get(viewIndex).entityId);
      const collection = nativeApi.db.lookupFaceCollection([reference.faceId]);
      if (collection.Size() !== 1) throw new Error('Expected exactly one native face: ' + reference.bodyId + ':' + reference.faceId);
      const face = collection.Get(0);
      if (Number(face.Id()) !== entityId || Number(face.GetBody().Id()) !== Number(item.model.Id())) {
        throw new Error('Native face identity mismatch: ' + reference.bodyId + ':' + reference.faceId);
      }
      const properties = collection.EvaluateMassProperties();
      const amounts = Array.from(properties?.amounts ?? [], Number);
      const peripheries = Array.from(properties?.peripheries ?? [], Number);
      if (amounts.length !== 1 || peripheries.length !== 1) {
        throw new Error('Unexpected native face mass-property result shape: ' + reference.bodyId + ':' + reference.faceId);
      }
      const mass = evaluator.MassProperties(Int32Array.of(entityId), Float64Array.of(1));
      const centroid = Array.from(mass?.centroids ?? [], Number);
      const errors = Array.from(mass?.errors ?? [], Number);
      if (mass?.ok !== 1 || errors.some(code => code !== 0) || centroid.length !== 3) {
        throw new Error('Native face area centroid evaluation failed: ' + reference.bodyId + ':' + reference.faceId);
      }
      return {
        face: reference,
        bodyVersionId: Number(versionId),
        entityId,
        surfaceType: String(face.GetSurface()?.surface?.constructor?.name ?? 'Unknown'),
        planar: Boolean(face.IsPlanar()),
        areaM2: amounts[0],
        boundaryLengthM: peripheries[0],
        areaCentroidM: centroid,
        loopCount: Number(face.GetLoops().length),
        innerLoopCount: Number(face.GetInnerLoops().length),
        nativeCheckCodes: Array.from(face.Check(), Number),
      };
    });
  }`, ["pk_default"], [{ faces }]);
}
function validateCurrentFaces(state, faces) {
  const bodies = new Map(state.bodies.map((body) => [body.id, body]));
  const requested = /* @__PURE__ */ new Map();
  for (const reference of faces) {
    const body = bodies.get(reference.bodyId);
    if (!body) throw new Error(`Unknown current body ID: ${reference.bodyId}`);
    if (body.type !== "Solid" && body.type !== "Sheet") {
      throw new Error(`Exact face properties require a Solid or Sheet body: ${reference.bodyId}`);
    }
    if (!body.faceIds.includes(reference.faceId)) {
      throw new Error(`Unknown current face ID ${reference.faceId} on body ${reference.bodyId}`);
    }
    requested.set(body.id, body);
  }
  return requested;
}
function validateNativeResult2(result, reference, bodyVersionId) {
  if (result.face.bodyId !== reference.bodyId || result.face.faceId !== reference.faceId || result.bodyVersionId !== bodyVersionId) {
    throw new Error(`Native face-property identity mismatch for ${reference.bodyId}:${reference.faceId}`);
  }
  if (!Number.isInteger(result.entityId) || result.entityId <= 0) throw new Error(`Invalid native entity ID for ${reference.bodyId}:${reference.faceId}`);
  if (!Number.isFinite(result.areaM2) || result.areaM2 <= 0) throw new Error(`Invalid native area for ${reference.bodyId}:${reference.faceId}`);
  if (!Number.isFinite(result.boundaryLengthM) || result.boundaryLengthM <= 0) throw new Error(`Invalid native boundary length for ${reference.bodyId}:${reference.faceId}`);
  if (result.areaCentroidM.length !== 3 || !result.areaCentroidM.every(Number.isFinite)) throw new Error(`Invalid native area centroid for ${reference.bodyId}:${reference.faceId}`);
  if (!Number.isInteger(result.loopCount) || !Number.isInteger(result.innerLoopCount) || result.loopCount < 1 || result.innerLoopCount < 0 || result.innerLoopCount > result.loopCount || result.planar && result.innerLoopCount === result.loopCount) {
    throw new Error(`Invalid native face-loop counts for ${reference.bodyId}:${reference.faceId}`);
  }
  if (!Array.isArray(result.nativeCheckCodes) || result.nativeCheckCodes.some((code) => !Number.isInteger(code))) {
    throw new Error(`Invalid native face-check result for ${reference.bodyId}:${reference.faceId}`);
  }
  if (result.nativeCheckCodes.length > 0) throw new Error(`Native face check failed for ${reference.bodyId}:${reference.faceId}`);
}
function samePersistentState4(before, after) {
  return before.documentToken === after.documentToken && before.revision === after.revision && before.undoDepth === after.undoDepth && before.redoDepth === after.redoDepth && JSON.stringify([...before.bodies].sort((left, right) => left.id - right.id)) === JSON.stringify([...after.bodies].sort((left, right) => left.id - right.id));
}

// work/adapter/src/plasticity/fastener-geometry.ts
var import_node_crypto4 = require("node:crypto");
var LENGTH_TOLERANCE_MM = 1e-5;
var ANGULAR_TOLERANCE3 = 1e-8;
async function inspectSingleFastenerPlate(runtime, request, sessionId) {
  if (!sessionId) throw new Error("MCP session ID is required");
  if (request.frontFaceId === request.backFaceId) throw new Error("Front and back face IDs must be distinct");
  const direction = normalize5(request.loadDirection);
  if (!direction) throw new Error("Load direction must be nonzero and finite");
  const before = await runtime.getState();
  const initialBinding = binding3(sessionId, before.documentToken, request, "unavailable");
  if (before.revision !== request.revision) return unsupported4(initialBinding, ["stale-reference"]);
  const matches = before.bodies.filter((body2) => body2.id === request.bodyId);
  if (matches.length !== 1) return unsupported4(initialBinding, [matches.length === 0 ? "unknown-body" : "duplicate-body"]);
  const body = matches[0];
  const reasons = validateBodyTopology(body, request);
  if (reasons.length > 0) return unsupported4(initialBinding, reasons);
  const front = await inspectPlanarSection(runtime, {
    bodyId: request.bodyId,
    faceId: request.frontFaceId,
    revision: request.revision,
    xDirection: direction
  }, sessionId);
  const back = await inspectPlanarSection(runtime, {
    bodyId: request.bodyId,
    faceId: request.backFaceId,
    revision: request.revision,
    xDirection: direction
  }, sessionId);
  if (front.status !== "verified") return unsupported4(initialBinding, front.reasons.map((reason) => `front:${reason}`));
  if (back.status !== "verified") return unsupported4(initialBinding, back.reasons.map((reason) => `back:${reason}`));
  if (!front.frame || !back.frame) return unsupported4(initialBinding, ["missing-face-frame"]);
  let frontDescriptor;
  let backDescriptor;
  try {
    frontDescriptor = describeFastenerFace(front);
    backDescriptor = describeFastenerFace(back);
  } catch (error) {
    return unsupported4(initialBinding, [error instanceof Error ? error.message : "invalid-fastener-face"]);
  }
  const frontNormal = normalize5(front.frame.normal);
  const backNormal = normalize5(back.frame.normal);
  if (!frontNormal || !backNormal || dot5(frontNormal, backNormal) > -1 + ANGULAR_TOLERANCE3) {
    return unsupported4(initialBinding, ["selected-faces-not-opposed"]);
  }
  if (Math.abs(dot5(direction, frontNormal)) > ANGULAR_TOLERANCE3) {
    return unsupported4(initialBinding, ["load-direction-not-in-face-plane"]);
  }
  if (!same(frontDescriptor.maxX - frontDescriptor.minX, backDescriptor.maxX - backDescriptor.minX) || !same(frontDescriptor.maxY - frontDescriptor.minY, backDescriptor.maxY - backDescriptor.minY) || !same(frontDescriptor.holeRadiusMm, backDescriptor.holeRadiusMm)) {
    return unsupported4(initialBinding, ["front-back-profiles-differ"]);
  }
  const frontOuterCenter = localToWorld(front, [
    (frontDescriptor.minX + frontDescriptor.maxX) / 2,
    (frontDescriptor.minY + frontDescriptor.maxY) / 2
  ]);
  const backOuterCenter = localToWorld(back, [
    (backDescriptor.minX + backDescriptor.maxX) / 2,
    (backDescriptor.minY + backDescriptor.maxY) / 2
  ]);
  const frontHole = localToWorld(front, frontDescriptor.holeCenter);
  const backHole = localToWorld(back, backDescriptor.holeCenter);
  const holeDelta = subtract4(backHole, frontHole);
  const thicknessMm = Math.abs(dot5(subtract4(back.frame.originMm, front.frame.originMm), frontNormal));
  if (!(thicknessMm > LENGTH_TOLERANCE_MM)) return unsupported4(initialBinding, ["zero-thickness"]);
  const outerDelta = subtract4(backOuterCenter, frontOuterCenter);
  const tangentialOuterOffset = subtract4(outerDelta, scale4(frontNormal, dot5(outerDelta, frontNormal)));
  if (Math.hypot(...tangentialOuterOffset) > LENGTH_TOLERANCE_MM || !same(Math.abs(dot5(outerDelta, frontNormal)), thicknessMm)) {
    return unsupported4(initialBinding, ["front-back-outlines-not-aligned"]);
  }
  const tangentialHoleOffset = subtract4(holeDelta, scale4(frontNormal, dot5(holeDelta, frontNormal)));
  if (Math.hypot(...tangentialHoleOffset) > LENGTH_TOLERANCE_MM || !same(Math.abs(dot5(holeDelta, frontNormal)), thicknessMm)) {
    return unsupported4(initialBinding, ["hole-axis-not-normal-to-faces"]);
  }
  const radius = frontDescriptor.holeRadiusMm;
  const cylinder = body.faces.find((face) => !face.planar);
  const cylinderAxis = cylinder.axisDirection === null ? null : normalize5(cylinder.axisDirection);
  if (!same(cylinder.radiusMm, radius) || cylinder.axisDirection !== null && (!cylinderAxis || Math.abs(Math.abs(dot5(cylinderAxis, frontNormal)) - 1) > ANGULAR_TOLERANCE3)) {
    return unsupported4(initialBinding, ["cylindrical-face-does-not-match-hole"]);
  }
  const geometry = {
    thicknessMm,
    holeDiameterMm: 2 * radius,
    loadedEdgeDistanceMm: frontDescriptor.maxX - frontDescriptor.holeCenter[0],
    oppositeEdgeDistanceMm: frontDescriptor.holeCenter[0] - frontDescriptor.minX,
    grossWidthMm: frontDescriptor.maxY - frontDescriptor.minY,
    sideClearancesMm: [
      frontDescriptor.holeCenter[1] - radius - frontDescriptor.minY,
      frontDescriptor.maxY - frontDescriptor.holeCenter[1] - radius
    ]
  };
  if (Object.values(geometry).flat().some((value) => !Number.isFinite(value))) {
    return unsupported4(initialBinding, ["non-finite-geometry"]);
  }
  if (geometry.loadedEdgeDistanceMm <= radius || geometry.oppositeEdgeDistanceMm <= radius || geometry.sideClearancesMm.some((value) => value < -LENGTH_TOLERANCE_MM)) {
    return unsupported4(initialBinding, ["hole-not-contained-in-plate"]);
  }
  const after = await runtime.getState();
  if (after.documentToken !== before.documentToken || after.revision !== before.revision) {
    return unsupported4(initialBinding, ["stale-reference"]);
  }
  const topologySignature2 = (0, import_node_crypto4.createHash)("sha256").update(JSON.stringify({
    bodyVersionId: body.versionId,
    faceCount: body.faceIds.length,
    edgeCount: body.edgeIds.length,
    front: front.binding.topologySignature,
    back: back.binding.topologySignature,
    geometry
  })).digest("hex");
  return {
    status: "verified",
    binding: binding3(sessionId, before.documentToken, request, topologySignature2),
    geometry,
    loadDirection: direction,
    holeCenterMm: midpoint(frontHole, backHole),
    source: "native-brep-opposed-faces",
    reasons: []
  };
}
function describeFastenerFace(section) {
  const descriptor = describeRectangularPerforatedFace(section);
  if (descriptor.holes.length !== 1) {
    throw new Error("fastener face requires exactly one circular hole");
  }
  const hole = descriptor.holes[0];
  return {
    minX: descriptor.minX,
    maxX: descriptor.maxX,
    minY: descriptor.minY,
    maxY: descriptor.maxY,
    holeCenter: hole.center,
    holeRadiusMm: hole.radiusMm
  };
}
function describeRectangularPerforatedFace(section) {
  if (section.status !== "verified" || !section.loops || !section.properties || !section.frame) {
    throw new Error("fastener face is not verified");
  }
  const circles = section.loops.flatMap((loop) => circularLoop(loop) ? [circularLoop(loop)] : []);
  const rectangles = section.loops.flatMap((loop) => rectangleLoop(loop) ? [rectangleLoop(loop)] : []);
  if (circles.length < 1 || rectangles.length !== 1 || section.loops.length !== circles.length + 1) {
    throw new Error("fastener face requires one axis-aligned rectangle and circular holes only");
  }
  return {
    ...rectangles[0],
    holes: circles.map((circle) => ({ center: circle.center, radiusMm: circle.radius }))
  };
}
function circularLoop(loop) {
  if (loop.segments.length === 0 || loop.segments.some((segment) => segment.kind !== "arc")) return null;
  const arcs = loop.segments.filter((segment) => segment.kind === "arc");
  const first = arcs[0];
  if (arcs.some((arc) => !same(arc.radius, first.radius) || !same(arc.center[0], first.center[0]) || !same(arc.center[1], first.center[1]))) return null;
  const sweep = arcs.reduce((sum, arc) => sum + arc.sweepRadians, 0);
  if (!same(Math.abs(sweep), 2 * Math.PI, ANGULAR_TOLERANCE3)) return null;
  return { center: [...first.center], radius: first.radius };
}
function rectangleLoop(loop) {
  if (loop.segments.length !== 4 || loop.segments.some((segment) => segment.kind !== "line")) return null;
  const lines = loop.segments.filter((segment) => segment.kind === "line");
  const points = lines.flatMap((line) => [line.start, line.end]);
  const xs = points.map((point) => point[0]);
  const ys = points.map((point) => point[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  if (!(maxX - minX > LENGTH_TOLERANCE_MM && maxY - minY > LENGTH_TOLERANCE_MM)) return null;
  for (const line of lines) {
    const horizontal = same(line.start[1], line.end[1]) && (same(line.start[1], minY) || same(line.start[1], maxY));
    const vertical = same(line.start[0], line.end[0]) && (same(line.start[0], minX) || same(line.start[0], maxX));
    if (!horizontal && !vertical) return null;
  }
  const corners = [[minX, minY], [maxX, minY], [maxX, maxY], [minX, maxY]];
  if (corners.some((corner) => !points.some((point) => same(point[0], corner[0]) && same(point[1], corner[1])))) return null;
  return { minX, maxX, minY, maxY };
}
function validateBodyTopology(body, request) {
  const reasons = [];
  if (body.type !== "Solid") reasons.push("non-solid");
  if (body.faceIds.length !== 7 || body.edgeIds.length !== 14) reasons.push("unsupported-body-topology");
  const front = body.faces.find((face) => face.id === request.frontFaceId);
  const back = body.faces.find((face) => face.id === request.backFaceId);
  if (!front) reasons.push("missing-front-face");
  else if (!front.planar) reasons.push("nonplanar-front-face");
  if (!back) reasons.push("missing-back-face");
  else if (!back.planar) reasons.push("nonplanar-back-face");
  const nonplanar = body.faces.filter((face) => !face.planar);
  if (nonplanar.length !== 1 || nonplanar[0]?.surfaceType !== "Cylinder" || !(nonplanar[0].radiusMm && nonplanar[0].radiusMm > 0)) {
    reasons.push("missing-single-cylindrical-hole-face");
  }
  return [...new Set(reasons)];
}
function localToWorld(section, point) {
  const frame = section.frame;
  const normal = normalize5(frame.normal);
  const x = normalize5(subtract4(frame.xDirection, scale4(normal, dot5(frame.xDirection, normal))));
  const y = normalize5(cross5(normal, x));
  return add2(frame.originMm, add2(scale4(x, point[0]), scale4(y, point[1])));
}
function binding3(sessionId, documentToken, request, topologySignature2) {
  return {
    sessionId,
    documentToken,
    revision: request.revision,
    bodyId: request.bodyId,
    frontFaceId: request.frontFaceId,
    backFaceId: request.backFaceId,
    loadDirection: normalize5(request.loadDirection) ?? [...request.loadDirection],
    topologySignature: topologySignature2
  };
}
function unsupported4(bindingValue, reasons) {
  return { status: "unsupported", binding: bindingValue, source: "native-brep-opposed-faces", reasons: [...new Set(reasons)] };
}
function same(left, right, tolerance = LENGTH_TOLERANCE_MM) {
  return Math.abs(left - right) <= tolerance;
}
function normalize5(value) {
  const length = Math.hypot(...value);
  return Number.isFinite(length) && length > ANGULAR_TOLERANCE3 ? scale4(value, 1 / length) : null;
}
function add2(left, right) {
  return [left[0] + right[0], left[1] + right[1], left[2] + right[2]];
}
function subtract4(left, right) {
  return [left[0] - right[0], left[1] - right[1], left[2] - right[2]];
}
function scale4(value, factor) {
  return [value[0] * factor, value[1] * factor, value[2] * factor];
}
function dot5(left, right) {
  return left[0] * right[0] + left[1] * right[1] + left[2] * right[2];
}
function cross5(left, right) {
  return [
    left[1] * right[2] - left[2] * right[1],
    left[2] * right[0] - left[0] * right[2],
    left[0] * right[1] - left[1] * right[0]
  ];
}
function midpoint(left, right) {
  return scale4(add2(left, right), 0.5);
}

// work/adapter/src/plasticity/integral-plate-geometry.ts
var LINEAR_TOLERANCE_MM = 1e-5;
var ANGULAR_TOLERANCE4 = 1e-8;
async function inspectIntegralRectangularPlate(runtime, request, sessionId) {
  if (!sessionId) throw new Error("MCP session ID is required");
  if (request.frontFaceId === request.backFaceId) throw new Error("Integral-plate face IDs must be distinct");
  const before = await runtime.getState();
  const binding5 = {
    sessionId,
    documentToken: before.documentToken,
    revision: request.revision,
    bodyId: request.bodyId
  };
  if (before.revision !== request.revision) return unsupported5(binding5, request, ["stale-reference"]);
  const matches = before.bodies.filter((body) => body.id === request.bodyId);
  if (matches.length !== 1) return unsupported5(binding5, request, [matches.length === 0 ? "unknown-body" : "duplicate-body"]);
  const front = await inspectPlanarSection(runtime, {
    bodyId: request.bodyId,
    faceId: request.frontFaceId,
    revision: request.revision,
    xDirection: request.xDirection
  }, sessionId);
  const back = await inspectPlanarSection(runtime, {
    bodyId: request.bodyId,
    faceId: request.backFaceId,
    revision: request.revision,
    xDirection: request.xDirection
  }, sessionId);
  if (front.status !== "verified") return unsupported5(binding5, request, front.reasons.map((reason) => `front:${reason}`));
  if (back.status !== "verified") return unsupported5(binding5, request, back.reasons.map((reason) => `back:${reason}`));
  if (!front.frame || !back.frame || !front.properties || !back.properties || !front.loops || !back.loops) {
    return unsupported5(binding5, request, ["missing-exact-face-evidence"]);
  }
  const reasons = /* @__PURE__ */ new Set();
  if (dot33(front.frame.normal, back.frame.normal) > -1 + ANGULAR_TOLERANCE4) reasons.add("faces-are-not-opposed");
  const frontSize = rectangularFaceSize(front);
  const backSize = rectangularFaceSize(back);
  if (!frontSize || !backSize) reasons.add("faces-are-not-exact-rectangles");
  const centerDelta = subtract32(back.properties.centroidMm, front.properties.centroidMm);
  const signedThickness = dot33(centerDelta, front.frame.normal);
  const inPlaneDelta = subtract32(centerDelta, scale32(front.frame.normal, signedThickness));
  if (Math.hypot(...inPlaneDelta) > LINEAR_TOLERANCE_MM) reasons.add("opposed-face-centroids-are-not-aligned");
  if (!Number.isFinite(signedThickness) || Math.abs(signedThickness) <= LINEAR_TOLERANCE_MM) reasons.add("invalid-wall-thickness");
  if (frontSize && backSize) {
    const thickness = Math.abs(signedThickness);
    const validInset = (frontSpan, backSpan) => {
      const difference = Math.abs(frontSpan - backSpan);
      return near(difference, 0) || near(difference, 2 * thickness);
    };
    if (!validInset(frontSize.lengthMm, backSize.lengthMm) || !validInset(frontSize.widthMm, backSize.widthMm)) {
      reasons.add("opposed-face-outlines-do-not-match-or-thickness-inset");
    }
  }
  const after = await runtime.getState();
  if (after.documentToken !== before.documentToken || after.revision !== before.revision) reasons.add("stale-reference");
  if (reasons.size > 0 || !frontSize || !backSize) return unsupported5(binding5, request, [...reasons]);
  return {
    status: "verified",
    binding: binding5,
    faces: { frontFaceId: request.frontFaceId, backFaceId: request.backFaceId },
    geometry: {
      lengthMm: (frontSize.lengthMm + backSize.lengthMm) / 2,
      widthMm: (frontSize.widthMm + backSize.widthMm) / 2,
      thicknessMm: Math.abs(signedThickness)
    },
    source: "native-brep-opposed-rectangular-faces",
    reasons: []
  };
}
function rectangularFaceSize(section) {
  if (!section.properties?.rectangular || section.properties.innerLoopCount !== 0 || section.loops?.length !== 1) return null;
  const segments = section.loops[0].segments;
  if (segments.length !== 4 || segments.some((segment) => segment.kind !== "line")) return null;
  const points = segments.flatMap((segment) => segment.kind === "line" ? [segment.start, segment.end] : []);
  const xs = cluster(points.map((point) => point[0]));
  const ys = cluster(points.map((point) => point[1]));
  if (xs.length !== 2 || ys.length !== 2) return null;
  for (const segment of segments) {
    if (segment.kind !== "line") return null;
    const dx = Math.abs(segment.end[0] - segment.start[0]);
    const dy = Math.abs(segment.end[1] - segment.start[1]);
    if (dx <= LINEAR_TOLERANCE_MM === dy <= LINEAR_TOLERANCE_MM) return null;
  }
  const lengthMm = xs[1] - xs[0];
  const widthMm = ys[1] - ys[0];
  if (!(lengthMm > 0 && widthMm > 0)) return null;
  return { lengthMm, widthMm };
}
function cluster(values) {
  const sorted = [...values].sort((left, right) => left - right);
  const output = [];
  for (const value of sorted) {
    if (output.length === 0 || Math.abs(value - output.at(-1)) > LINEAR_TOLERANCE_MM) output.push(value);
  }
  return output;
}
function unsupported5(binding5, request, reasons) {
  return {
    status: "unsupported",
    binding: binding5,
    faces: { frontFaceId: request.frontFaceId, backFaceId: request.backFaceId },
    source: "native-brep-opposed-rectangular-faces",
    reasons: [...new Set(reasons)]
  };
}
function dot33(left, right) {
  return left[0] * right[0] + left[1] * right[1] + left[2] * right[2];
}
function subtract32(left, right) {
  return [left[0] - right[0], left[1] - right[1], left[2] - right[2]];
}
function scale32(vector, scale8) {
  return [vector[0] * scale8, vector[1] * scale8, vector[2] * scale8];
}
function near(left, right, tolerance = LINEAR_TOLERANCE_MM) {
  return Math.abs(left - right) <= tolerance;
}

// work/adapter/src/plasticity/fastener-group-geometry.ts
var import_node_crypto5 = require("node:crypto");
var ANGULAR_TOLERANCE5 = 1e-8;
var LENGTH_TOLERANCE_MM2 = 1e-5;
async function inspectFastenerGroupGeometry(runtime, request, sessionId) {
  if (!sessionId) throw new Error("MCP session ID is required");
  if (request.cylindricalFaceIds.length < 2) throw new Error("At least two cylindrical face IDs are required");
  if (new Set(request.cylindricalFaceIds).size !== request.cylindricalFaceIds.length) {
    throw new Error("Cylindrical face IDs must be unique");
  }
  const frame = frameFromOriginNormalX(request.frame.originMm, request.frame.normal, request.frame.xDirection);
  const before = await runtime.getState();
  const initialBinding = binding4(sessionId, before.documentToken, request, frame, "unavailable");
  if (before.revision !== request.revision) return unsupported6(initialBinding, ["stale-reference"]);
  const bodyMatches = before.bodies.filter((candidate) => candidate.id === request.bodyId);
  if (bodyMatches.length !== 1) return unsupported6(initialBinding, [bodyMatches.length === 0 ? "unknown-body" : "duplicate-body"]);
  const body = bodyMatches[0];
  if (body.type !== "Solid") return unsupported6(initialBinding, ["non-solid"]);
  const fasteners = [];
  for (const faceId of request.cylindricalFaceIds) {
    const matches = body.faces.filter((candidate) => candidate.id === faceId);
    if (matches.length !== 1) return unsupported6(initialBinding, [`face-${faceId}-${matches.length === 0 ? "missing" : "ambiguous"}`]);
    const face = matches[0];
    if (face.surfaceType !== "Cylinder" || face.planar) {
      return unsupported6(initialBinding, [`face-${faceId}-not-cylindrical`]);
    }
    if (face.radiusMm === null || !Number.isFinite(face.radiusMm) || face.radiusMm <= 0) {
      return unsupported6(initialBinding, [`face-${faceId}-invalid-radius`]);
    }
    if (face.axisOriginMm === null || face.axisDirection === null) {
      return unsupported6(initialBinding, [`face-${faceId}-missing-axis`]);
    }
    let axis;
    try {
      axis = normalize(face.axisDirection, `Face ${faceId} axis`);
    } catch {
      return unsupported6(initialBinding, [`face-${faceId}-invalid-axis`]);
    }
    const alignment = dot(axis, frame.normal);
    if (Math.abs(Math.abs(alignment) - 1) > ANGULAR_TOLERANCE5) {
      return unsupported6(initialBinding, [`face-${faceId}-axis-not-normal-to-frame`]);
    }
    const parameter = dot(subtract(frame.originMm, face.axisOriginMm), frame.normal) / alignment;
    const centerMm = add(face.axisOriginMm, scale(axis, parameter));
    const relative = subtract(centerMm, frame.originMm);
    const fastener = {
      id: faceId,
      faceId,
      centerMm,
      xMm: dot(relative, frame.xDirection),
      yMm: dot(relative, frame.yDirection),
      diameterMm: 2 * face.radiusMm,
      axisDirection: axis
    };
    const duplicate = fasteners.find(
      (candidate) => Math.hypot(candidate.xMm - fastener.xMm, candidate.yMm - fastener.yMm) <= LENGTH_TOLERANCE_MM2
    );
    if (duplicate) return unsupported6(initialBinding, [`duplicate-projected-center:${duplicate.faceId}:${faceId}`]);
    fasteners.push(fastener);
  }
  const after = await runtime.getState();
  if (after.documentToken !== before.documentToken || after.revision !== before.revision) {
    return unsupported6(initialBinding, ["stale-reference"]);
  }
  const topologySignature2 = (0, import_node_crypto5.createHash)("sha256").update(JSON.stringify({
    bodyId: body.id,
    bodyVersionId: body.versionId,
    frame,
    faces: fasteners.map((fastener) => ({
      faceId: fastener.faceId,
      centerMm: fastener.centerMm,
      diameterMm: fastener.diameterMm,
      axisDirection: fastener.axisDirection
    }))
  })).digest("hex");
  const evidence2 = [];
  const assignments = {};
  for (const [index, fastener] of fasteners.entries()) {
    const locator = `document=${before.documentToken};revision=${before.revision};body=${body.id};face=${fastener.faceId}`;
    const xId = `fastener-${fastener.faceId}-x`;
    const yId = `fastener-${fastener.faceId}-y`;
    evidence2.push(
      { id: xId, label: `${fastener.faceId} center X in group frame`, status: "measured", unit: "mm", value: fastener.xMm, sourceLocator: `${locator};field=axis-center-x`, dependsOn: [] },
      { id: yId, label: `${fastener.faceId} center Y in group frame`, status: "measured", unit: "mm", value: fastener.yMm, sourceLocator: `${locator};field=axis-center-y`, dependsOn: [] },
      { id: `fastener-${fastener.faceId}-diameter`, label: `${fastener.faceId} cylindrical face diameter`, status: "measured", unit: "mm", value: fastener.diameterMm, sourceLocator: `${locator};field=cylinder-radius`, dependsOn: [] }
    );
    assignments[`fasteners.${index}.xMm`] = xId;
    assignments[`fasteners.${index}.yMm`] = yId;
  }
  const verifiedBinding = binding4(sessionId, before.documentToken, request, frame, topologySignature2);
  return {
    status: "verified",
    binding: verifiedBinding,
    frame,
    fasteners,
    evidence: evidence2,
    assignments,
    loadDistributionGeometry: {
      fasteners: fasteners.map(({ id, xMm, yMm }) => ({ id, xMm, yMm })),
      evidence: evidence2,
      assignments,
      binding: verifiedBinding
    },
    source: "native-brep-cylindrical-faces",
    reasons: []
  };
}
function binding4(sessionId, documentToken, request, frame, topologySignature2) {
  return {
    sessionId,
    documentToken,
    revision: request.revision,
    bodyId: request.bodyId,
    cylindricalFaceIds: [...request.cylindricalFaceIds],
    frame,
    topologySignature: topologySignature2
  };
}
function unsupported6(bindingValue, reasons) {
  return {
    status: "unsupported",
    binding: bindingValue,
    source: "native-brep-cylindrical-faces",
    reasons: [...new Set(reasons)]
  };
}

// work/adapter/src/plasticity/fastener-group-layout.ts
var import_node_crypto6 = require("node:crypto");
var LENGTH_TOLERANCE_MM3 = 1e-5;
async function inspectFastenerGroupLayout(runtime, request, sessionId) {
  validateRequest(request);
  const group = await inspectFastenerGroupGeometry(runtime, request, sessionId);
  const initialBinding = layoutBinding(group.binding, request.boundaryFaceId, request.opposedFaceId, "unavailable");
  if (group.status !== "verified" || !group.frame || !group.fasteners) {
    return unsupported7(initialBinding, group.reasons);
  }
  const section = await inspectPlanarSection(runtime, {
    bodyId: request.bodyId,
    faceId: request.boundaryFaceId,
    revision: request.revision,
    xDirection: group.frame.xDirection
  }, sessionId);
  if (section.status !== "verified" || !section.frame || !section.loops || !section.properties) {
    return unsupported7(initialBinding, section.reasons.map((reason) => `boundary:${reason}`));
  }
  if (section.binding.documentToken !== group.binding.documentToken || section.binding.revision !== group.binding.revision) {
    return unsupported7(initialBinding, ["stale-reference"]);
  }
  let descriptor;
  try {
    descriptor = describeRectangularPerforatedFace(section);
  } catch (error) {
    return unsupported7(initialBinding, [error instanceof Error ? error.message : "unsupported-boundary-profile"]);
  }
  if (descriptor.holes.length !== group.fasteners.length) {
    return unsupported7(initialBinding, ["boundary-hole-count-does-not-match-selected-fasteners"]);
  }
  const sectionNormal = normalize6(section.frame.normal);
  const sectionX = normalize6(section.frame.xDirection);
  if (!sectionNormal || !sectionX) return unsupported7(initialBinding, ["invalid-boundary-frame"]);
  const sectionY = normalize6(cross6(sectionNormal, sectionX));
  if (!sectionY) return unsupported7(initialBinding, ["invalid-boundary-frame"]);
  let thicknessMm;
  let opposed;
  if (request.opposedFaceId !== void 0) {
    if (request.opposedFaceId.trim().length === 0 || request.opposedFaceId === request.boundaryFaceId) {
      return unsupported7(initialBinding, ["opposed-face-must-be-distinct"]);
    }
    opposed = await inspectPlanarSection(runtime, {
      bodyId: request.bodyId,
      faceId: request.opposedFaceId,
      revision: request.revision,
      xDirection: group.frame.xDirection
    }, sessionId);
    if (opposed.status !== "verified" || !opposed.frame || !opposed.loops) {
      return unsupported7(initialBinding, (opposed.reasons.length ? opposed.reasons : ["missing-opposed-face-evidence"]).map((reason) => `opposed:${reason}`));
    }
    if (opposed.binding.documentToken !== group.binding.documentToken || opposed.binding.revision !== group.binding.revision) {
      return unsupported7(initialBinding, ["stale-reference"]);
    }
    let opposedDescriptor;
    try {
      opposedDescriptor = describeRectangularPerforatedFace(opposed);
    } catch (error) {
      return unsupported7(initialBinding, [`opposed:${error instanceof Error ? error.message : "invalid-profile"}`]);
    }
    const opposedNormal = normalize6(opposed.frame.normal);
    if (!opposedNormal || dot6(opposedNormal, sectionNormal) > -1 + 1e-8) {
      return unsupported7(initialBinding, ["selected-faces-not-opposed"]);
    }
    const sizeX = descriptor.maxX - descriptor.minX;
    const sizeY = descriptor.maxY - descriptor.minY;
    if (Math.abs(sizeX - (opposedDescriptor.maxX - opposedDescriptor.minX)) > LENGTH_TOLERANCE_MM3 || Math.abs(sizeY - (opposedDescriptor.maxY - opposedDescriptor.minY)) > LENGTH_TOLERANCE_MM3 || descriptor.holes.length !== opposedDescriptor.holes.length) {
      return unsupported7(initialBinding, ["opposed-face-profiles-differ"]);
    }
    const frontCenter = pointOnSection(section, [(descriptor.minX + descriptor.maxX) / 2, (descriptor.minY + descriptor.maxY) / 2]);
    const backCenter = pointOnSection(opposed, [(opposedDescriptor.minX + opposedDescriptor.maxX) / 2, (opposedDescriptor.minY + opposedDescriptor.maxY) / 2]);
    const centerDelta = subtract5(backCenter, frontCenter);
    const signedThickness = dot6(centerDelta, sectionNormal);
    const tangentialDelta = subtract5(centerDelta, scale5(sectionNormal, signedThickness));
    if (Math.hypot(...tangentialDelta) > LENGTH_TOLERANCE_MM3) {
      return unsupported7(initialBinding, ["opposed-face-outlines-not-aligned"]);
    }
    if (!(Math.abs(signedThickness) > LENGTH_TOLERANCE_MM3)) {
      return unsupported7(initialBinding, ["invalid-plate-thickness"]);
    }
    const unmatchedBackHoles = new Set(opposedDescriptor.holes.map((_hole, index) => index));
    for (const frontHole of descriptor.holes) {
      const frontWorld = pointOnSection(section, frontHole.center);
      const world = subtract5(frontWorld, scale5(sectionNormal, -signedThickness));
      const relative = subtract5(world, opposed.frame.originMm);
      if (Math.abs(dot6(relative, opposedNormal)) > LENGTH_TOLERANCE_MM3) {
        return unsupported7(initialBinding, ["opposed-hole-axes-do-not-cross-back-face"]);
      }
      const opposedY = normalize6(cross6(opposedNormal, normalize6(opposed.frame.xDirection)));
      if (!opposedY) return unsupported7(initialBinding, ["invalid-opposed-face-frame"]);
      const local = [dot6(relative, opposed.frame.xDirection), dot6(relative, opposedY)];
      const match = opposedDescriptor.holes.findIndex((hole, index) => unmatchedBackHoles.has(index) && Math.hypot(hole.center[0] - local[0], hole.center[1] - local[1]) <= LENGTH_TOLERANCE_MM3 && Math.abs(hole.radiusMm - frontHole.radiusMm) <= LENGTH_TOLERANCE_MM3);
      if (match < 0) return unsupported7(initialBinding, ["opposed-face-hole-profiles-differ"]);
      unmatchedBackHoles.delete(match);
    }
    thicknessMm = Math.abs(signedThickness);
  }
  const matchedHoleIndexes = /* @__PURE__ */ new Set();
  const fasteners = [];
  for (const fastener of group.fasteners) {
    const relative = subtract5(fastener.centerMm, section.frame.originMm);
    if (Math.abs(dot6(relative, sectionNormal)) > LENGTH_TOLERANCE_MM3) {
      return unsupported7(initialBinding, [`fastener-${fastener.faceId}-axis-does-not-intersect-boundary-face`]);
    }
    const localCenterMm = { x: dot6(relative, sectionX), y: dot6(relative, sectionY) };
    const matchIndex = descriptor.holes.findIndex(
      (hole, index) => !matchedHoleIndexes.has(index) && Math.hypot(hole.center[0] - localCenterMm.x, hole.center[1] - localCenterMm.y) <= LENGTH_TOLERANCE_MM3 && Math.abs(2 * hole.radiusMm - fastener.diameterMm) <= LENGTH_TOLERANCE_MM3
    );
    if (matchIndex < 0) return unsupported7(initialBinding, [`fastener-${fastener.faceId}-does-not-match-boundary-hole`]);
    matchedHoleIndexes.add(matchIndex);
    const radius = fastener.diameterMm / 2;
    const centerToEdgesMm = {
      minX: localCenterMm.x - descriptor.minX,
      maxX: descriptor.maxX - localCenterMm.x,
      minY: localCenterMm.y - descriptor.minY,
      maxY: descriptor.maxY - localCenterMm.y
    };
    const holeEdgeClearancesMm = mapEdges(centerToEdgesMm, (value) => value - radius);
    fasteners.push({
      id: fastener.id,
      faceId: fastener.faceId,
      centerMm: fastener.centerMm,
      localCenterMm,
      holeDiameterMm: fastener.diameterMm,
      centerToEdgesMm,
      holeEdgeClearancesMm,
      minimumCenterToEdgeMm: minimumEdge(centerToEdgesMm),
      minimumHoleEdgeClearanceMm: minimumEdge(holeEdgeClearancesMm)
    });
  }
  const pairs = [];
  for (let first = 0; first < fasteners.length; first += 1) {
    for (let second = first + 1; second < fasteners.length; second += 1) {
      const left = fasteners[first];
      const right = fasteners[second];
      const centerSpacingMm = Math.hypot(
        left.localCenterMm.x - right.localCenterMm.x,
        left.localCenterMm.y - right.localCenterMm.y
      );
      pairs.push({
        firstId: left.id,
        secondId: right.id,
        centerSpacingMm,
        holeLigamentMm: centerSpacingMm - (left.holeDiameterMm + right.holeDiameterMm) / 2
      });
    }
  }
  const envelopes = (request.requirements?.envelopes ?? []).map((requirement) => {
    const radius = requirement.diameterMm / 2;
    const envelopeFasteners = fasteners.map((fastener) => ({
      fastenerId: fastener.id,
      boundaryClearanceMm: fastener.minimumCenterToEdgeMm - radius
    }));
    const envelopePairs = pairs.map((pair2) => ({
      firstId: pair2.firstId,
      secondId: pair2.secondId,
      mutualClearanceMm: pair2.centerSpacingMm - requirement.diameterMm
    }));
    return {
      id: requirement.id,
      diameterMm: requirement.diameterMm,
      minimumBoundaryClearanceMm: Math.min(...envelopeFasteners.map((item) => item.boundaryClearanceMm)),
      minimumMutualClearanceMm: Math.min(...envelopePairs.map((item) => item.mutualClearanceMm)),
      fasteners: envelopeFasteners,
      pairs: envelopePairs
    };
  });
  const failures = evaluate(request.requirements, fasteners, pairs, envelopes);
  const topologySignature2 = (0, import_node_crypto6.createHash)("sha256").update(JSON.stringify({
    group: group.binding.topologySignature,
    boundary: section.binding.topologySignature,
    opposed: opposed?.binding.topologySignature,
    thicknessMm,
    matchedHoles: fasteners.map((fastener) => ({ id: fastener.id, localCenterMm: fastener.localCenterMm, holeDiameterMm: fastener.holeDiameterMm }))
  })).digest("hex");
  const binding5 = layoutBinding(group.binding, request.boundaryFaceId, request.opposedFaceId, topologySignature2);
  const frame = { ...section.frame, yDirection: sectionY };
  return {
    status: "verified",
    binding: binding5,
    measurementSource: thicknessMm === void 0 ? "native-brep-boundary-and-cylindrical-faces" : "native-brep-opposed-boundaries-and-cylindrical-faces",
    plate: {
      boundaryFaceId: request.boundaryFaceId,
      ...request.opposedFaceId === void 0 ? {} : { opposedFaceId: request.opposedFaceId },
      frame,
      boundsMm: { minX: descriptor.minX, maxX: descriptor.maxX, minY: descriptor.minY, maxY: descriptor.maxY },
      sizeMm: { x: descriptor.maxX - descriptor.minX, y: descriptor.maxY - descriptor.minY },
      ...thicknessMm === void 0 ? {} : { thicknessMm }
    },
    fasteners,
    pairs,
    envelopes,
    evaluation: {
      status: request.requirements === void 0 ? "measured" : failures.length === 0 ? "pass" : "fail",
      ...request.requirements === void 0 ? {} : { basis: request.requirements.basis },
      failures
    },
    checkedScope: "Exact rectangular-face fastener layout only: hole placement, edge distance, pitch, ligament, and supplied circular mounting envelopes. This is not a strength, preload, thread, bearing, pullout, fatigue, or tool-motion check.",
    reasons: []
  };
}
function evaluate(requirements, fasteners, pairs, envelopes) {
  if (!requirements) return [];
  const failures = [];
  const check = (code, subjectIds, actualMm, requiredMm) => {
    if (actualMm + LENGTH_TOLERANCE_MM3 < requiredMm) failures.push({ code, subjectIds, actualMm, requiredMm, marginMm: actualMm - requiredMm });
  };
  for (const fastener of fasteners) {
    if (requirements.minimumCenterToEdgeMm !== void 0) check("MINIMUM_CENTER_TO_EDGE", [fastener.id], fastener.minimumCenterToEdgeMm, requirements.minimumCenterToEdgeMm);
    if (requirements.minimumHoleEdgeClearanceMm !== void 0) check("MINIMUM_HOLE_EDGE_CLEARANCE", [fastener.id], fastener.minimumHoleEdgeClearanceMm, requirements.minimumHoleEdgeClearanceMm);
  }
  for (const pair2 of pairs) {
    if (requirements.minimumCenterSpacingMm !== void 0) check("MINIMUM_CENTER_SPACING", [pair2.firstId, pair2.secondId], pair2.centerSpacingMm, requirements.minimumCenterSpacingMm);
    if (requirements.minimumHoleLigamentMm !== void 0) check("MINIMUM_HOLE_LIGAMENT", [pair2.firstId, pair2.secondId], pair2.holeLigamentMm, requirements.minimumHoleLigamentMm);
  }
  for (const envelope of envelopes) {
    const requirement = requirements.envelopes.find((candidate) => candidate.id === envelope.id);
    for (const fastener of envelope.fasteners) check("ENVELOPE_BOUNDARY_CLEARANCE", [envelope.id, fastener.fastenerId], fastener.boundaryClearanceMm, requirement.minimumBoundaryClearanceMm);
    for (const pair2 of envelope.pairs) check("ENVELOPE_MUTUAL_CLEARANCE", [envelope.id, pair2.firstId, pair2.secondId], pair2.mutualClearanceMm, requirement.minimumMutualClearanceMm);
  }
  return failures;
}
function validateRequest(request) {
  if (!request.boundaryFaceId.trim()) throw new Error("Boundary face ID is required");
  const requirements = request.requirements;
  if (!requirements) return;
  if (!requirements.basis.trim()) throw new Error("Fastener layout requirements require a basis");
  const optionalValues = [requirements.minimumCenterToEdgeMm, requirements.minimumHoleEdgeClearanceMm, requirements.minimumCenterSpacingMm, requirements.minimumHoleLigamentMm];
  if (optionalValues.every((value) => value === void 0) && (requirements.envelopes?.length ?? 0) === 0) {
    throw new Error("At least one fastener layout requirement is required");
  }
  for (const value of optionalValues) if (value !== void 0 && (!Number.isFinite(value) || value < 0)) throw new Error("Fastener layout requirements must be finite and nonnegative");
  const ids = /* @__PURE__ */ new Set();
  for (const envelope of requirements.envelopes ?? []) {
    if (!envelope.id.trim() || ids.has(envelope.id)) throw new Error("Fastener layout envelope IDs must be nonempty and unique");
    ids.add(envelope.id);
    if (!Number.isFinite(envelope.diameterMm) || envelope.diameterMm <= 0) throw new Error("Fastener layout envelope diameter must be positive");
    if (![envelope.minimumBoundaryClearanceMm, envelope.minimumMutualClearanceMm].every((value) => Number.isFinite(value) && value >= 0)) {
      throw new Error("Fastener layout envelope clearances must be finite and nonnegative");
    }
  }
}
function layoutBinding(group, boundaryFaceId, opposedFaceId, topologySignature2) {
  return {
    ...group,
    boundaryFaceId,
    ...opposedFaceId === void 0 ? {} : { opposedFaceId },
    cylindricalFaceIds: [...group.cylindricalFaceIds],
    groupTopologySignature: group.topologySignature,
    topologySignature: topologySignature2
  };
}
function pointOnSection(section, local) {
  if (!section.frame) throw new Error("Section frame is required");
  const normal = normalize6(section.frame.normal);
  const xDirection = normalize6(section.frame.xDirection);
  if (!normal || !xDirection) throw new Error("Section frame directions must be nonzero");
  const yDirection = normalize6(cross6(normal, xDirection));
  if (!yDirection) throw new Error("Section frame directions must not be parallel");
  return [0, 1, 2].map((axis) => section.frame.originMm[axis] + xDirection[axis] * local[0] + yDirection[axis] * local[1]);
}
function unsupported7(binding5, reasons) {
  return {
    status: "unsupported",
    binding: binding5,
    measurementSource: "native-brep-boundary-and-cylindrical-faces",
    reasons: [...new Set(reasons)]
  };
}
function mapEdges(edges, map) {
  return { minX: map(edges.minX), maxX: map(edges.maxX), minY: map(edges.minY), maxY: map(edges.maxY) };
}
function minimumEdge(edges) {
  return Math.min(edges.minX, edges.maxX, edges.minY, edges.maxY);
}
function subtract5(left, right) {
  return [left[0] - right[0], left[1] - right[1], left[2] - right[2]];
}
function scale5(vector, amount) {
  return [vector[0] * amount, vector[1] * amount, vector[2] * amount];
}
function dot6(left, right) {
  return left[0] * right[0] + left[1] * right[1] + left[2] * right[2];
}
function cross6(left, right) {
  return [left[1] * right[2] - left[2] * right[1], left[2] * right[0] - left[0] * right[2], left[0] * right[1] - left[1] * right[0]];
}
function normalize6(value) {
  const magnitude4 = Math.hypot(...value);
  return Number.isFinite(magnitude4) && magnitude4 > 0 ? [value[0] / magnitude4, value[1] / magnitude4, value[2] / magnitude4] : null;
}

// work/adapter/src/plasticity/polygon-clearance.ts
var EPSILON = 1e-10;
var MAX_FACE_TRIANGLES = 4096;
function measureNonparallelPolygonClearance(firstLoops, secondLoops) {
  const firstNormal = polygonNormal(firstLoops[0] ?? [], "First");
  const secondNormal = polygonNormal(secondLoops[0] ?? [], "Second");
  if (magnitude2(cross7(firstNormal, secondNormal)) <= 1e-8) throw new Error("Polygon clearance requires nonparallel face planes");
  const firstTriangles = triangulateRegion(firstLoops, firstNormal, "First").map((triangle) => ({ triangle, bounds: triangleBounds(triangle) }));
  const secondTriangles = triangulateRegion(secondLoops, secondNormal, "Second").map((triangle) => ({ triangle, bounds: triangleBounds(triangle) }));
  let closest;
  for (const first of firstTriangles) {
    for (const second of secondTriangles) {
      if (closest && boundsDistanceSquared(first.bounds, second.bounds) > closest.distanceMm ** 2) continue;
      const a = first.triangle;
      const b = second.triangle;
      const intersection = triangleIntersection(a, b, firstNormal, secondNormal);
      if (intersection) return { distanceMm: 0, first: intersection, second: intersection };
      for (const point of [a.a, a.b, a.c]) closest = chooseCloser(closest, pair(point, closestPointOnTriangle(point, b)));
      for (const point of [b.a, b.b, b.c]) closest = chooseCloser(closest, reverse(pair(point, closestPointOnTriangle(point, a))));
      for (const [aStart, aEnd] of triangleEdges(a)) {
        for (const [bStart, bEnd] of triangleEdges(b)) {
          const pairResult = closestSegments(aStart, aEnd, bStart, bEnd);
          closest = chooseCloser(closest, pairResult);
        }
      }
    }
  }
  if (!closest) throw new Error("Polygon clearance could not construct triangle pairs");
  return closest;
}
function polygonNormal(vertices, label) {
  if (vertices.length < 3) throw new Error(`${label} polygon requires at least three vertices`);
  if (vertices.length > 512) throw new Error(`${label} polygon exceeds the 512-vertex limit`);
  if (vertices.some((point) => point.length !== 3 || !point.every(Number.isFinite))) throw new Error(`${label} polygon coordinates must be finite`);
  const origin = vertices[0];
  let normal = [0, 0, 0];
  for (let index = 1; index < vertices.length - 1; index += 1) {
    normal = cross7(subtract6(vertices[index], origin), subtract6(vertices[index + 1], origin));
    if (magnitude2(normal) > EPSILON) break;
  }
  if (magnitude2(normal) <= EPSILON) throw new Error(`${label} polygon is degenerate`);
  normal = normalize7(normal);
  for (const point of vertices) {
    if (Math.abs(dot7(subtract6(point, origin), normal)) > 1e-7) throw new Error(`${label} polygon vertices are not coplanar`);
  }
  return normal;
}
function triangulateRegion(loops, normal, label) {
  if (loops.length === 0) throw new Error(`${label} polygon region requires at least one boundary loop`);
  const totalVertices = loops.reduce((count, loop) => count + loop.length, 0);
  if (totalVertices > 512) throw new Error(`${label} polygon region exceeds the 512-vertex limit`);
  const origin = loops[0][0];
  const reference = Math.abs(normal[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0];
  const x = normalize7(cross7(reference, normal));
  const y = cross7(normal, x);
  const pointsByLoop = loops.map((vertices, loopIndex) => {
    if (vertices.length < 3) throw new Error(`${label} polygon boundary loop requires at least three vertices`);
    const loopNormal = polygonNormal(vertices, `${label} loop ${loopIndex + 1}`);
    if (magnitude2(cross7(loopNormal, normal)) > 1e-8 || vertices.some((point) => Math.abs(dot7(subtract6(point, origin), normal)) > 1e-7)) {
      throw new Error(`${label} polygon boundary loops must share one plane`);
    }
    const points = vertices.map((point) => {
      const relative = subtract6(point, origin);
      return [dot7(relative, x), dot7(relative, y)];
    });
    for (let index = 0; index < points.length; index += 1) {
      if (distanceSquared2(points[index], points[(index + 1) % points.length]) <= EPSILON * EPSILON) {
        throw new Error(`${label} polygon has a zero-length boundary edge`);
      }
    }
    validateSimpleLoop(points, label);
    const indices = removeCollinearVertices(points, label);
    return indices.map((index) => points[index]);
  });
  for (let firstLoop = 0; firstLoop < pointsByLoop.length; firstLoop += 1) {
    const first = pointsByLoop[firstLoop];
    for (let secondLoop = firstLoop + 1; secondLoop < pointsByLoop.length; secondLoop += 1) {
      const second = pointsByLoop[secondLoop];
      for (let firstEdge = 0; firstEdge < first.length; firstEdge += 1) {
        for (let secondEdge = 0; secondEdge < second.length; secondEdge += 1) {
          if (segmentsIntersect2(
            first[firstEdge],
            first[(firstEdge + 1) % first.length],
            second[secondEdge],
            second[(secondEdge + 1) % second.length]
          )) {
            throw new Error(`${label} polygon boundary loops must be disjoint and non-touching`);
          }
        }
      }
    }
  }
  const xBreaks = [...new Set(pointsByLoop.flatMap((loop) => loop.map((point) => point[0])))].sort((a, b) => a - b);
  const triangles = [];
  for (let slab = 0; slab < xBreaks.length - 1; slab += 1) {
    const left = xBreaks[slab];
    const right = xBreaks[slab + 1];
    if (right - left <= EPSILON) continue;
    const middle = (left + right) / 2;
    const crossings = [];
    for (const loop of pointsByLoop) {
      for (let edge = 0; edge < loop.length; edge += 1) {
        const start = loop[edge];
        const end = loop[(edge + 1) % loop.length];
        if (Math.min(start[0], end[0]) < middle && Math.max(start[0], end[0]) > middle) {
          crossings.push({ start, end, y: interpolateY(start, end, middle) });
        }
      }
    }
    crossings.sort((a, b) => a.y - b.y);
    if (crossings.length % 2 !== 0) throw new Error(`${label} polygon region has an invalid boundary parity`);
    for (let index = 0; index < crossings.length; index += 2) {
      const lower = crossings[index];
      const upper = crossings[index + 1];
      if (upper.y - lower.y <= EPSILON) continue;
      const corners = [
        [left, interpolateY(lower.start, lower.end, left)],
        [right, interpolateY(lower.start, lower.end, right)],
        [right, interpolateY(upper.start, upper.end, right)],
        [left, interpolateY(upper.start, upper.end, left)]
      ];
      const mapped = corners.map((point) => add4(origin, add4(scale6(x, point[0]), scale6(y, point[1]))));
      for (const candidate of [
        { a: mapped[0], b: mapped[1], c: mapped[2] },
        { a: mapped[0], b: mapped[2], c: mapped[3] }
      ]) {
        if (magnitude2(cross7(subtract6(candidate.b, candidate.a), subtract6(candidate.c, candidate.a))) > EPSILON) {
          if (triangles.length >= MAX_FACE_TRIANGLES) throw new Error(`${label} polygon region exceeds the ${MAX_FACE_TRIANGLES}-triangle decomposition limit`);
          triangles.push(candidate);
        }
      }
    }
  }
  if (triangles.length === 0) throw new Error(`${label} polygon region is degenerate`);
  return triangles;
}
function validateSimpleLoop(points, label) {
  for (let first = 0; first < points.length; first += 1) {
    const firstNext = (first + 1) % points.length;
    const previous = points[(first + points.length - 1) % points.length];
    const current = points[first];
    const next = points[firstNext];
    if (Math.abs(orient(previous, current, next)) <= EPSILON && (current[0] - previous[0]) * (current[0] - next[0]) + (current[1] - previous[1]) * (current[1] - next[1]) > EPSILON) {
      throw new Error(`${label} polygon boundary must form a simple polygon`);
    }
    for (let second = first + 1; second < points.length; second += 1) {
      const secondNext = (second + 1) % points.length;
      if (first === second || firstNext === second || secondNext === first) continue;
      if (segmentsIntersect2(points[first], points[firstNext], points[second], points[secondNext])) {
        throw new Error(`${label} polygon boundary must form a simple polygon`);
      }
    }
  }
}
function removeCollinearVertices(points, label) {
  const indices = points.map((_, index) => index);
  let changed = true;
  while (changed && indices.length > 3) {
    changed = false;
    for (let cursor = 0; cursor < indices.length; cursor += 1) {
      const previous = indices[(cursor + indices.length - 1) % indices.length];
      const current = indices[cursor];
      const next = indices[(cursor + 1) % indices.length];
      if (Math.abs(orient(points[previous], points[current], points[next])) <= EPSILON && (points[current][0] - points[previous][0]) * (points[current][0] - points[next][0]) + (points[current][1] - points[previous][1]) * (points[current][1] - points[next][1]) <= EPSILON) {
        indices.splice(cursor, 1);
        changed = true;
        break;
      }
    }
  }
  if (indices.length < 3) throw new Error(`${label} polygon is degenerate`);
  return indices;
}
function interpolateY(start, end, x) {
  const ratio = (x - start[0]) / (end[0] - start[0]);
  return start[1] + ratio * (end[1] - start[1]);
}
function segmentsIntersect2(a, b, c, d) {
  const abC = orient(a, b, c);
  const abD = orient(a, b, d);
  const cdA = orient(c, d, a);
  const cdB = orient(c, d, b);
  if ((abC > EPSILON && abD < -EPSILON || abC < -EPSILON && abD > EPSILON) && (cdA > EPSILON && cdB < -EPSILON || cdA < -EPSILON && cdB > EPSILON)) return true;
  return Math.abs(abC) <= EPSILON && pointOnSegment2(c, a, b) || Math.abs(abD) <= EPSILON && pointOnSegment2(d, a, b) || Math.abs(cdA) <= EPSILON && pointOnSegment2(a, c, d) || Math.abs(cdB) <= EPSILON && pointOnSegment2(b, c, d);
}
function pointOnSegment2(point, start, end) {
  return point[0] >= Math.min(start[0], end[0]) - EPSILON && point[0] <= Math.max(start[0], end[0]) + EPSILON && point[1] >= Math.min(start[1], end[1]) - EPSILON && point[1] <= Math.max(start[1], end[1]) + EPSILON;
}
function distanceSquared2(a, b) {
  return (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
}
function triangleBounds(triangle) {
  const points = [triangle.a, triangle.b, triangle.c];
  return {
    min: [0, 1, 2].map((axis) => Math.min(...points.map((point) => point[axis]))),
    max: [0, 1, 2].map((axis) => Math.max(...points.map((point) => point[axis])))
  };
}
function boundsDistanceSquared(first, second) {
  return [0, 1, 2].reduce((distance4, axis) => {
    const separation = Math.max(0, first.min[axis] - second.max[axis], second.min[axis] - first.max[axis]);
    return distance4 + separation * separation;
  }, 0);
}
function triangleIntersection(first, second, firstNormal, secondNormal) {
  for (const [start, end] of triangleEdges(first)) {
    const intersection = segmentTriangleIntersection(start, end, second, secondNormal);
    if (intersection) return intersection;
  }
  for (const [start, end] of triangleEdges(second)) {
    const intersection = segmentTriangleIntersection(start, end, first, firstNormal);
    if (intersection) return intersection;
  }
  return null;
}
function segmentTriangleIntersection(start, end, triangle, normal) {
  const startDistance = dot7(subtract6(start, triangle.a), normal);
  const endDistance = dot7(subtract6(end, triangle.a), normal);
  if (startDistance * endDistance > EPSILON || Math.abs(startDistance - endDistance) <= EPSILON) return null;
  const parameter = startDistance / (startDistance - endDistance);
  if (parameter < -EPSILON || parameter > 1 + EPSILON) return null;
  const hit = add4(start, scale6(subtract6(end, start), Math.max(0, Math.min(1, parameter))));
  return pointInTriangle(hit, triangle, normal) ? hit : null;
}
function closestPointOnTriangle(point, triangle) {
  const normal = normalize7(cross7(subtract6(triangle.b, triangle.a), subtract6(triangle.c, triangle.a)));
  const projected = subtract6(point, scale6(normal, dot7(subtract6(point, triangle.a), normal)));
  if (pointInTriangle(projected, triangle, normal)) return projected;
  let best;
  for (const [start, end] of triangleEdges(triangle)) best = chooseCloser(best, pointSegmentPair(point, start, end));
  if (!best) throw new Error("Triangle has no boundary segments");
  return best.second;
}
function pointInTriangle(point, triangle, normal) {
  const first = dot7(cross7(subtract6(triangle.b, triangle.a), subtract6(point, triangle.a)), normal);
  const second = dot7(cross7(subtract6(triangle.c, triangle.b), subtract6(point, triangle.b)), normal);
  const third = dot7(cross7(subtract6(triangle.a, triangle.c), subtract6(point, triangle.c)), normal);
  return first >= -1e-8 && second >= -1e-8 && third >= -1e-8 || first <= 1e-8 && second <= 1e-8 && third <= 1e-8;
}
function pointSegmentPair(point, start, end) {
  const direction = subtract6(end, start);
  const lengthSquared = dot7(direction, direction);
  const parameter = lengthSquared <= EPSILON ? 0 : Math.max(0, Math.min(1, dot7(subtract6(point, start), direction) / lengthSquared));
  const closest = add4(start, scale6(direction, parameter));
  return pair(point, closest);
}
function closestSegments(firstStart, firstEnd, secondStart, secondEnd) {
  const firstDirection = subtract6(firstEnd, firstStart);
  const secondDirection = subtract6(secondEnd, secondStart);
  const offset = subtract6(firstStart, secondStart);
  const a = dot7(firstDirection, firstDirection);
  const e = dot7(secondDirection, secondDirection);
  if (a <= EPSILON || e <= EPSILON) return pair(closestPointOnSegment(firstStart, secondStart, secondEnd), closestPointOnSegment(secondStart, firstStart, firstEnd));
  const b = dot7(firstDirection, secondDirection);
  const c = dot7(firstDirection, offset);
  const f = dot7(secondDirection, offset);
  const denominator = a * e - b * b;
  const parallelTolerance = Number.EPSILON * a * e * 32;
  let firstParameter = Math.abs(denominator) <= parallelTolerance ? 0 : Math.max(0, Math.min(1, (b * f - c * e) / denominator));
  let secondParameter = (b * firstParameter + f) / e;
  if (secondParameter < 0) {
    secondParameter = 0;
    firstParameter = Math.max(0, Math.min(1, -c / a));
  } else if (secondParameter > 1) {
    secondParameter = 1;
    firstParameter = Math.max(0, Math.min(1, (b - c) / a));
  }
  return pair(add4(firstStart, scale6(firstDirection, firstParameter)), add4(secondStart, scale6(secondDirection, secondParameter)));
}
function closestPointOnSegment(point, start, end) {
  const direction = subtract6(end, start);
  const lengthSquared = dot7(direction, direction);
  const parameter = lengthSquared <= EPSILON ? 0 : Math.max(0, Math.min(1, dot7(subtract6(point, start), direction) / lengthSquared));
  return add4(start, scale6(direction, parameter));
}
function triangleEdges(triangle) {
  return [[triangle.a, triangle.b], [triangle.b, triangle.c], [triangle.c, triangle.a]];
}
function chooseCloser(current, candidate) {
  return current && current.distanceMm <= candidate.distanceMm ? current : candidate;
}
function pair(first, second) {
  return { first, second, distanceMm: magnitude2(subtract6(first, second)) };
}
function reverse(value) {
  return { ...value, first: value.second, second: value.first };
}
function orient(a, b, c) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}
function add4(a, b) {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}
function subtract6(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
function scale6(value, factor) {
  return [value[0] * factor, value[1] * factor, value[2] * factor];
}
function dot7(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
function cross7(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function magnitude2(value) {
  return Math.hypot(...value);
}
function normalize7(value) {
  const length = magnitude2(value);
  if (!Number.isFinite(length) || length <= EPSILON) throw new Error("Polygon geometry has a zero-length vector");
  return scale6(value, 1 / length);
}

// work/adapter/src/plasticity/measurements.ts
function measurePointDistance(state, first, second, revision) {
  requireRevision(state, revision);
  const firstPoint = resolveMeasurementPoint(state, first);
  const secondPoint = resolveMeasurementPoint(state, second);
  const deltaMm = subtract7(secondPoint, firstPoint);
  return {
    documentToken: state.documentToken,
    revision: state.revision,
    measurementSource: pointMeasurementSource(first, second),
    first: { reference: first, pointMm: firstPoint },
    second: { reference: second, pointMm: secondPoint },
    deltaMm,
    distanceMm: magnitude3(deltaMm)
  };
}
function measurePointToLinearEdge(state, point, edgeReference, revision) {
  requireRevision(state, revision);
  const pointMm = resolveMeasurementPoint(state, point);
  const edge = requireEdge(state, edgeReference);
  if (!edge.line) throw new Error("Measurement edge must be linear");
  if (!Number.isFinite(edge.lengthMm) || edge.lengthMm <= 0) throw new Error("Measurement edge length must be positive and finite");
  const direction = normalize8(edge.tangent, "Measurement edge direction");
  const startMm = subtract7(edge.centerMm, scale7(direction, edge.lengthMm / 2));
  const projectedDistanceMm = dot8(subtract7(pointMm, startMm), direction);
  const unclampedEdgeParameter = projectedDistanceMm / edge.lengthMm;
  const infiniteLineProjectionMm = add5(startMm, scale7(direction, projectedDistanceMm));
  const clampedDistanceMm = clamp(projectedDistanceMm, 0, edge.lengthMm);
  const closestPointMm = add5(startMm, scale7(direction, clampedDistanceMm));
  const toInfiniteLine = subtract7(pointMm, infiniteLineProjectionMm);
  const toFiniteSegment = subtract7(pointMm, closestPointMm);
  return {
    documentToken: state.documentToken,
    revision: state.revision,
    measurementSource: point.type === "coordinates" ? "native-brep-and-explicit-coordinates" : "native-brep",
    point: { reference: point, pointMm },
    edge: { ...edgeReference, pointMm: edge.centerMm, direction, lengthMm: edge.lengthMm },
    infiniteLineProjectionMm,
    closestPointMm,
    supportingLineDistanceMm: magnitude3(toInfiniteLine),
    finiteSegmentDistanceMm: magnitude3(toFiniteSegment),
    unclampedEdgeParameter,
    clampedToEndpoint: unclampedEdgeParameter < 0 || unclampedEdgeParameter > 1
  };
}
function measurePointToSampledCurveEdge(state, point, edgeReference, revision, samples, approximation, wireSegment) {
  requireRevision(state, revision);
  const pointMm = resolveMeasurementPoint(state, point);
  let curveType;
  let lengthMm;
  if ("edgeId" in edgeReference) {
    const edge = requireEdge(state, edgeReference);
    if (edge.line || edge.circle) throw new Error("Sampled curved-edge measurement requires a non-linear, non-circular B-Rep edge");
    curveType = edge.curveType;
    lengthMm = edge.lengthMm;
  } else {
    const body = state.bodies.find((candidate) => candidate.id === edgeReference.bodyId);
    if (body?.type !== "Wire" || !wireSegment || wireSegment.bodyId !== edgeReference.bodyId || wireSegment.segmentEntityId !== edgeReference.segmentEntityId) {
      throw new Error("Sampled curved-edge measurement requires current Wire segment geometry");
    }
    if (wireSegment.linear || wireSegment.circular) throw new Error("Sampled curved-edge measurement requires a non-linear, non-circular B-Rep edge");
    curveType = wireSegment.curveType;
    lengthMm = wireSegment.lengthMm;
  }
  requirePositiveFinite(lengthMm, "Measurement edge length");
  requirePositiveFinite(approximation.requestedToleranceMm, "Requested curve approximation tolerance");
  if (!Number.isFinite(approximation.maxObservedChordDeviationMm) || approximation.maxObservedChordDeviationMm < 0) {
    throw new Error("Observed curve chord deviation must be finite and nonnegative");
  }
  if (samples.length < 2) throw new Error("At least two native curve samples are required");
  let previousParameter = -1;
  for (const sample of samples) {
    if (!Number.isFinite(sample.normalizedParameter) || sample.normalizedParameter < 0 || sample.normalizedParameter > 1 || sample.normalizedParameter <= previousParameter) {
      throw new Error("Native curve sample parameters must be finite, strictly ascending, and within 0..1");
    }
    if (sample.positionMm.length !== 3 || sample.positionMm.some((value) => !Number.isFinite(value))) {
      throw new Error("Native curve sample positions must contain three finite coordinates");
    }
    previousParameter = sample.normalizedParameter;
  }
  if (samples[0].normalizedParameter !== 0 || samples.at(-1).normalizedParameter !== 1) {
    throw new Error("Native curve samples must include both trimmed-edge endpoints");
  }
  let closestPointEstimateMm;
  let closestParameterEstimate;
  let estimatedDistanceMm = Number.POSITIVE_INFINITY;
  for (let index = 0; index < samples.length - 1; index += 1) {
    const first = samples[index];
    const second = samples[index + 1];
    const segment = subtract7(second.positionMm, first.positionMm);
    const segmentLengthSquared = dot8(segment, segment);
    const fraction = segmentLengthSquared === 0 ? 0 : clamp(dot8(subtract7(pointMm, first.positionMm), segment) / segmentLengthSquared, 0, 1);
    const candidate = add5(first.positionMm, scale7(segment, fraction));
    const distanceMm = magnitude3(subtract7(pointMm, candidate));
    if (distanceMm < estimatedDistanceMm) {
      estimatedDistanceMm = distanceMm;
      closestPointEstimateMm = candidate;
      closestParameterEstimate = first.normalizedParameter + (second.normalizedParameter - first.normalizedParameter) * fraction;
    }
  }
  if (!closestPointEstimateMm || closestParameterEstimate === void 0 || !Number.isFinite(estimatedDistanceMm)) {
    throw new Error("Could not find a finite sampled point-to-curve distance");
  }
  return {
    documentToken: state.documentToken,
    revision: state.revision,
    exact: false,
    measurementSource: "native-brep-sampled-polyline",
    point: { reference: point, pointMm },
    edge: { ...edgeReference, curveType, lengthMm },
    closestPointEstimateMm,
    normalizedParameterEstimate: closestParameterEstimate,
    estimatedDistanceMm,
    approximationToleranceMm: approximation.requestedToleranceMm,
    maxObservedChordDeviationMm: approximation.maxObservedChordDeviationMm,
    toleranceObserved: approximation.maxObservedChordDeviationMm <= approximation.requestedToleranceMm,
    sampleCount: samples.length
  };
}
function measurePointToCircularEdge(state, point, edgeReference, revision, wireSegment) {
  requireRevision(state, revision);
  const pointMm = resolveMeasurementPoint(state, point);
  const edge = "edgeId" in edgeReference ? requireEdge(state, edgeReference) : resolveWireCircularSegment(state, edgeReference, wireSegment);
  const circle = edge.circleGeometry;
  if (!edge.circle || circle === void 0) throw new Error("Measurement edge requires exact circular B-Rep geometry");
  const circleCenterMm = circle.centerMm;
  requirePositiveFinite(circle.radiusMm, "Measurement circle radius");
  requirePositiveFinite(edge.lengthMm, "Measurement edge length");
  const normal = normalize8(circle.normal, "Measurement circle normal");
  const reference = normalize8(circle.reference, "Measurement circle reference");
  if (Math.abs(dot8(normal, reference)) > 1e-6) throw new Error("Measurement circle reference must lie in its plane");
  const secondAxis = normalize8(cross8(normal, reference), "Measurement circle second axis");
  const radiusMm = circle.radiusMm;
  const circumferenceMm = 2 * Math.PI * radiusMm;
  const fullCircle = Math.abs(edge.lengthMm - circumferenceMm) <= Math.max(1e-6, circumferenceMm * 1e-9);
  if (edge.lengthMm > circumferenceMm + Math.max(1e-6, circumferenceMm * 1e-9)) {
    throw new Error("Measurement circular edge length exceeds one full circumference");
  }
  const startVector = validateCirclePoint(circle.startMm, circleCenterMm, normal, radiusMm, "start");
  const midpointVector = validateCirclePoint(circle.midpointMm, circleCenterMm, normal, radiusMm, "midpoint");
  const endVector = validateCirclePoint(circle.endMm, circleCenterMm, normal, radiusMm, "end");
  const startAngle = circleAngle(startVector, reference, secondAxis);
  const midpointAngle = circleAngle(midpointVector, reference, secondAxis);
  const endAngle = circleAngle(endVector, reference, secondAxis);
  let sweepRadians = 2 * Math.PI;
  if (!fullCircle) {
    const positiveSweep = positiveAngle(endAngle - startAngle);
    const midpointOnPositiveSweep = positiveAngle(midpointAngle - startAngle) <= positiveSweep + 1e-9;
    sweepRadians = midpointOnPositiveSweep ? positiveSweep : positiveSweep - 2 * Math.PI;
    if (Math.abs(sweepRadians) <= 1e-9 || Math.abs(Math.abs(sweepRadians) * radiusMm - edge.lengthMm) > Math.max(1e-5, edge.lengthMm * 1e-8)) {
      throw new Error("Measurement circular arc trim does not match its exact native length");
    }
  }
  const relativePoint = subtract7(pointMm, circleCenterMm);
  const axialDistanceMm = dot8(relativePoint, normal);
  const radialVector = subtract7(relativePoint, scale7(normal, axialDistanceMm));
  const radialLengthMm = magnitude3(radialVector);
  const supportingCircleDistanceMm = Math.hypot(axialDistanceMm, radialLengthMm - radiusMm);
  let normalizedArcParameter = null;
  let closestPointMm;
  let clampedToEndpoint = false;
  const angularTolerance = 1e-9;
  if (radialLengthMm <= 1e-12) {
    closestPointMm = [...circle.startMm];
  } else {
    const projectedAngle = circleAngle(radialVector, reference, secondAxis);
    const parameter = fullCircle ? positiveAngle(projectedAngle - startAngle) / (2 * Math.PI) : circularArcParameter(projectedAngle, startAngle, sweepRadians, angularTolerance);
    if (parameter !== null) {
      normalizedArcParameter = parameter;
      const closestAngle = startAngle + sweepRadians * parameter;
      const radialDirection = add5(scale7(reference, Math.cos(closestAngle)), scale7(secondAxis, Math.sin(closestAngle)));
      closestPointMm = add5(circleCenterMm, scale7(radialDirection, radiusMm));
    } else {
      const startDistanceMm = magnitude3(subtract7(pointMm, circle.startMm));
      const endDistanceMm = magnitude3(subtract7(pointMm, circle.endMm));
      if (startDistanceMm <= endDistanceMm) {
        closestPointMm = [...circle.startMm];
        clampedToEndpoint = true;
      } else {
        closestPointMm = [...circle.endMm];
        clampedToEndpoint = true;
      }
    }
  }
  return {
    documentToken: state.documentToken,
    revision: state.revision,
    measurementSource: point.type === "coordinates" ? "native-brep-and-explicit-coordinates" : "native-brep",
    method: "native-brep-circular-trim",
    point: { reference: point, pointMm },
    edge: {
      ...edgeReference,
      centerMm: circleCenterMm,
      radiusMm,
      normal,
      reference,
      startAngleRadians: startAngle,
      sweepRadians,
      lengthMm: edge.lengthMm,
      fullCircle
    },
    closestPointMm,
    supportingCircleDistanceMm,
    finiteArcDistanceMm: magnitude3(subtract7(pointMm, closestPointMm)),
    normalizedArcParameter,
    clampedToEndpoint
  };
}
function resolveWireCircularSegment(state, reference, segment) {
  const body = state.bodies.find((candidate) => candidate.id === reference.bodyId);
  if (!body || body.type !== "Wire") throw new Error("Circular segment reference must belong to a current Wire");
  if (!Number.isInteger(reference.segmentEntityId) || reference.segmentEntityId < 0) throw new Error("Circular Wire segment entity ID must be a nonnegative integer");
  if (!segment || segment.segmentEntityId !== reference.segmentEntityId) throw new Error("Circular Wire segment metadata is unavailable or stale");
  return {
    circle: true,
    lengthMm: segment.lengthMm,
    circleGeometry: segment.circleGeometry
  };
}
function measurePointToPlanarFace(state, point, faceReference, revision) {
  requireRevision(state, revision);
  const pointMm = resolveMeasurementPoint(state, point);
  const face = requireFace(state, faceReference);
  if (!face.planar) throw new Error("Measurement face must be planar");
  if (face.edgeIds.length < 1 || face.edgeIds.length > 8192) {
    throw new Error("Measurement face must have between 1 and 8192 boundary edges");
  }
  const body = state.bodies.find((candidate) => candidate.id === faceReference.bodyId);
  if (!body?.vertices) throw new Error("Measurement face requires exact native B-Rep vertices");
  if (new Set(face.edgeIds).size !== face.edgeIds.length) throw new Error("Measurement face boundary contains duplicate edges");
  const vertexById = new Map(body.vertices.map((vertex) => [vertex.id, vertex]));
  const normal = normalize8(face.normal, "Measurement face normal");
  const boundarySegments = [];
  const fullCircleBoundaries = [];
  for (const edgeId of face.edgeIds) {
    const edge = requireEdge(state, { bodyId: faceReference.bodyId, edgeId });
    if (!edge.line) {
      if (!edge.circle || edge.circleGeometry === void 0) {
        throw new Error("Measurement face supports only linear edges and exact circular arcs");
      }
      const circle = edge.circleGeometry;
      requirePositiveFinite(circle.radiusMm, "Measurement circle radius");
      const circumferenceMm = 2 * Math.PI * circle.radiusMm;
      const circleCheck = measurePointToCircularEdge(state, point, { bodyId: faceReference.bodyId, edgeId }, revision);
      if (Math.abs(dot8(circleCheck.edge.normal, normal)) < 1 - 1e-6) {
        throw new Error(`Measurement face circular boundary edge ${edgeId} must lie in the planar face`);
      }
      if (Math.abs(dot8(subtract7(circle.centerMm, face.centerMm), normal)) > 1e-6) {
        throw new Error(`Measurement face circular boundary edge ${edgeId} is not on the reported planar face`);
      }
      if (circleCheck.edge.fullCircle) {
        if (Math.abs(edge.lengthMm - circumferenceMm) > Math.max(1e-6, circumferenceMm * 1e-9)) {
          throw new Error(`Measurement face circular boundary edge ${edgeId} must be a complete circle`);
        }
        if (edge.vertexIds.length > 1) throw new Error(`Measurement face circular boundary edge ${edgeId} must be a full circle without distinct endpoints`);
        if (edge.vertexIds.length === 1) {
          const seamVertex = vertexById.get(edge.vertexIds[0]);
          if (!seamVertex || magnitude3(subtract7(seamVertex.positionMm, circle.startMm)) > 1e-6) {
            throw new Error(`Measurement face circular boundary edge ${edgeId} has incomplete seam-vertex topology`);
          }
        }
        fullCircleBoundaries.push({ id: edgeId, centerMm: circle.centerMm, radiusMm: circle.radiusMm });
        continue;
      }
      if (edge.vertexIds.length !== 2 || edge.vertexIds[0] === edge.vertexIds[1]) {
        throw new Error(`Measurement face circular arc ${edgeId} must have two distinct endpoint vertices`);
      }
      const firstVertex = vertexById.get(edge.vertexIds[0]);
      const secondVertex = vertexById.get(edge.vertexIds[1]);
      if (!firstVertex || !secondVertex) throw new Error(`Measurement face circular arc ${edgeId} has unavailable endpoint vertices`);
      const endpointToleranceMm = 1e-6;
      const firstStart = magnitude3(subtract7(firstVertex.positionMm, circle.startMm)) <= endpointToleranceMm;
      const firstEnd = magnitude3(subtract7(firstVertex.positionMm, circle.endMm)) <= endpointToleranceMm;
      const secondStart = magnitude3(subtract7(secondVertex.positionMm, circle.startMm)) <= endpointToleranceMm;
      const secondEnd = magnitude3(subtract7(secondVertex.positionMm, circle.endMm)) <= endpointToleranceMm;
      let startVertex;
      let endVertex;
      if (firstStart && secondEnd) {
        startVertex = firstVertex;
        endVertex = secondVertex;
      } else if (secondStart && firstEnd) {
        startVertex = secondVertex;
        endVertex = firstVertex;
      } else {
        throw new Error(`Measurement face circular arc ${edgeId} endpoint vertices do not match native arc trim`);
      }
      for (const vertex of [startVertex, endVertex]) {
        const planeOffsetMm = dot8(subtract7(vertex.positionMm, face.centerMm), normal);
        if (Math.abs(planeOffsetMm) > 1e-6) throw new Error(`Measurement face circular arc ${edgeId} is not on the reported planar face`);
      }
      const circleReference = normalize8(circle.reference, "Measurement circle reference");
      boundarySegments.push({
        id: edgeId,
        startVertexId: startVertex.id,
        endVertexId: endVertex.id,
        startPointMm: circle.startMm,
        endPointMm: circle.endMm,
        curve: {
          kind: "arc",
          centerMm: circle.centerMm,
          radiusMm: circle.radiusMm,
          normal: circleCheck.edge.normal,
          reference: circleReference,
          secondAxis: normalize8(cross8(circleCheck.edge.normal, circleReference), "Measurement circle second axis"),
          startAngleRadians: circleCheck.edge.startAngleRadians,
          sweepRadians: circleCheck.edge.sweepRadians
        }
      });
      continue;
    }
    if (edge.vertexIds.length !== 2 || edge.vertexIds[0] === edge.vertexIds[1]) {
      throw new Error(`Measurement face boundary edge ${edgeId} must have two distinct endpoint vertices`);
    }
    const firstVertexId = edge.vertexIds[0];
    const secondVertexId = edge.vertexIds[1];
    const start = vertexById.get(firstVertexId);
    const end = vertexById.get(secondVertexId);
    if (!start || !end) throw new Error(`Measurement face boundary edge ${edgeId} has unavailable endpoint vertices`);
    for (const vertex of [start, end]) {
      const planeOffsetMm = dot8(subtract7(vertex.positionMm, face.centerMm), normal);
      if (Math.abs(planeOffsetMm) > 1e-6) throw new Error(`Measurement face boundary edge ${edgeId} is not on the reported planar face`);
    }
    boundarySegments.push({
      id: edgeId,
      startVertexId: start.id,
      endVertexId: end.id,
      startPointMm: start.positionMm,
      endPointMm: end.positionMm,
      curve: { kind: "line" }
    });
  }
  const loops = assembleFaceBoundaryLoops(boundarySegments);
  const referenceAxis = Math.abs(normal[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0];
  const xAxis = normalize8(cross8(referenceAxis, normal), "Measurement face projection axis");
  const yAxis = cross8(normal, xAxis);
  const project2 = (positionMm) => {
    const relative = subtract7(positionMm, face.centerMm);
    return [dot8(relative, xAxis), dot8(relative, yAxis)];
  };
  const signedPlaneDistanceMm = dot8(subtract7(pointMm, face.centerMm), normal);
  const projectedPointMm = subtract7(pointMm, scale7(normal, signedPlaneDistanceMm));
  const projectedPoint = project2(projectedPointMm);
  const containingLoopCount = loops.filter((loop) => pointInsideFaceBoundaryLoop(projectedPoint, loop, project2)).length + fullCircleBoundaries.filter((loop) => {
    const center = project2(loop.centerMm);
    return Math.hypot(projectedPoint[0] - center[0], projectedPoint[1] - center[1]) <= loop.radiusMm + 1e-9;
  }).length;
  const isInsideTrimmedFace = containingLoopCount % 2 === 1;
  let closestPointMm;
  let minimumDistanceMm;
  let closestFeature;
  if (isInsideTrimmedFace) {
    closestPointMm = projectedPointMm;
    minimumDistanceMm = Math.abs(signedPlaneDistanceMm);
    closestFeature = { type: "face-interior", faceId: faceReference.faceId };
  } else {
    const closestBoundary = face.edgeIds.reduce((best, edgeId) => {
      const edge = requireEdge(state, { bodyId: faceReference.bodyId, edgeId });
      let distanceMm;
      let closestPointMm2;
      if (edge.line) {
        const result = measurePointToLinearEdge(state, point, { bodyId: faceReference.bodyId, edgeId }, revision);
        distanceMm = result.finiteSegmentDistanceMm;
        closestPointMm2 = result.closestPointMm;
      } else {
        const result = measurePointToCircularEdge(state, point, { bodyId: faceReference.bodyId, edgeId }, revision);
        distanceMm = result.finiteArcDistanceMm;
        closestPointMm2 = result.closestPointMm;
      }
      if (best && distanceMm >= best.distanceMm) return best;
      return { distanceMm, pointMm: closestPointMm2, edgeId };
    }, null);
    if (!closestBoundary) throw new Error("Measurement face boundary has no measurable edges");
    closestPointMm = closestBoundary.pointMm;
    minimumDistanceMm = closestBoundary.distanceMm;
    closestFeature = { type: "boundary-edge", edgeId: closestBoundary.edgeId };
  }
  return {
    documentToken: state.documentToken,
    revision: state.revision,
    measurementSource: point.type === "coordinates" ? "native-brep-and-explicit-coordinates" : "native-brep",
    method: "native-brep-planar-linear-and-circular-trim",
    point: { reference: point, pointMm },
    face: faceReference,
    signedPlaneDistanceMm,
    supportingPlaneDistanceMm: Math.abs(signedPlaneDistanceMm),
    minimumDistanceMm,
    closestPointMm,
    closestFeature
  };
}
function assembleFaceBoundaryLoops(edges) {
  const adjacency = /* @__PURE__ */ new Map();
  const edgeById = new Map(edges.map((edge) => [edge.id, edge]));
  for (const edge of edges) {
    adjacency.set(edge.startVertexId, [...adjacency.get(edge.startVertexId) ?? [], edge.id]);
    adjacency.set(edge.endVertexId, [...adjacency.get(edge.endVertexId) ?? [], edge.id]);
  }
  if ([...adjacency.values()].some((incidentEdges) => incidentEdges.length !== 2)) {
    throw new Error("Measurement face boundary must form closed linear loops with connected arc endpoints");
  }
  const visited = /* @__PURE__ */ new Set();
  const loops = [];
  for (const edge of edges) {
    if (visited.has(edge.id)) continue;
    const startVertexId = edge.startVertexId;
    let currentVertexId = startVertexId;
    let previousEdgeId;
    const loop = [];
    for (let step = 0; ; step += 1) {
      if (step >= edges.length) throw new Error("Measurement face boundary loop did not close");
      const nextEdgeId = adjacency.get(currentVertexId)?.find((edgeId) => edgeId !== previousEdgeId);
      if (!nextEdgeId) throw new Error("Measurement face boundary contains an open loop");
      if (visited.has(nextEdgeId)) throw new Error("Measurement face boundary loops are not disjoint");
      visited.add(nextEdgeId);
      const nextEdge = orientFaceBoundarySegment(edgeById.get(nextEdgeId), currentVertexId);
      loop.push(nextEdge);
      previousEdgeId = nextEdgeId;
      currentVertexId = nextEdge.endVertexId;
      if (currentVertexId === startVertexId) break;
    }
    if (loop.length < 2) throw new Error("Measurement face boundary loop must contain at least 2 edges");
    loops.push(loop);
  }
  if (visited.size !== edges.length) throw new Error("Measurement face boundary contains unassigned edges");
  return loops;
}
function readPlanarFaceRegion(state, reference, planeOriginMm, planeNormal, expectedOffsetMm = 0) {
  const face = requireFace(state, reference);
  if (face.edgeIds.length < 1 || face.edgeIds.length > 512) {
    throw new Error("Exact parallel-face clearance requires 1 through 512 boundary edges per face");
  }
  if (new Set(face.edgeIds).size !== face.edgeIds.length) throw new Error("Clearance face boundary contains duplicate edges");
  const body = state.bodies.find((candidate) => candidate.id === reference.bodyId);
  if (!body?.vertices) throw new Error("Exact parallel-face clearance requires native B-Rep vertices");
  const vertexById = new Map(body.vertices.map((vertex) => [vertex.id, vertex]));
  const boundarySegments = [];
  const circles = [];
  for (const edgeId of face.edgeIds) {
    const edge = requireEdge(state, { bodyId: reference.bodyId, edgeId });
    if (edge.circle) {
      const circle = edge.circleGeometry;
      if (!circle) throw new Error(`Clearance circular boundary edge ${edgeId} has no exact native circle data`);
      requirePositiveFinite(circle.radiusMm, "Clearance circle radius");
      const circumferenceMm = 2 * Math.PI * circle.radiusMm;
      const circleNormal = normalize8(circle.normal, "Clearance circle normal");
      if (Math.abs(dot8(circleNormal, planeNormal)) < 1 - 1e-6) throw new Error(`Clearance circle ${edgeId} must lie in the planar face`);
      if (![...circle.centerMm, ...circle.startMm, ...circle.midpointMm, ...circle.endMm].every(Number.isFinite)) throw new Error(`Clearance circle ${edgeId} must have finite native coordinates`);
      const circleOffset = dot8(subtract7(circle.centerMm, planeOriginMm), planeNormal);
      if (Math.abs(circleOffset - expectedOffsetMm) > 1e-6) throw new Error(`Clearance circle ${edgeId} is outside the parallel face plane`);
      if (!Number.isFinite(edge.lengthMm) || edge.lengthMm <= 0 || edge.lengthMm > circumferenceMm + Math.max(1e-6, circumferenceMm * 1e-9)) {
        throw new Error(`Clearance circular boundary edge ${edgeId} has an invalid native length`);
      }
      const isFullCircle = Math.abs(edge.lengthMm - circumferenceMm) <= Math.max(1e-6, circumferenceMm * 1e-9);
      if (isFullCircle) {
        if (edge.vertexIds.length > 1) throw new Error(`Clearance full circle ${edgeId} cannot have multiple distinct seam vertices`);
        if (edge.vertexIds.length === 1) {
          const seamVertex = vertexById.get(edge.vertexIds[0]);
          if (!seamVertex || !seamVertex.positionMm.every(Number.isFinite) || magnitude3(subtract7(seamVertex.positionMm, circle.startMm)) > 1e-6) {
            throw new Error(`Clearance full circle ${edgeId} has incomplete seam-vertex topology`);
          }
        }
        circles.push({ id: edgeId, centerMm: circle.centerMm, radiusMm: circle.radiusMm });
        continue;
      }
      const edgeCheck = measurePointToCircularEdge(
        state,
        { type: "coordinates", pointMm: circle.midpointMm },
        { bodyId: reference.bodyId, edgeId },
        state.revision
      );
      if (edge.vertexIds.length !== 2 || edge.vertexIds[0] === edge.vertexIds[1]) {
        throw new Error(`Clearance circular arc ${edgeId} must have two distinct endpoint vertices`);
      }
      const firstVertex = vertexById.get(edge.vertexIds[0]);
      const secondVertex = vertexById.get(edge.vertexIds[1]);
      if (!firstVertex || !secondVertex) throw new Error(`Clearance circular arc ${edgeId} has unavailable endpoint vertices`);
      if (![...firstVertex.positionMm, ...secondVertex.positionMm].every(Number.isFinite)) {
        throw new Error(`Clearance circular arc ${edgeId} endpoint coordinates must be finite`);
      }
      const firstIsStart = magnitude3(subtract7(firstVertex.positionMm, circle.startMm)) <= 1e-6;
      const firstIsEnd = magnitude3(subtract7(firstVertex.positionMm, circle.endMm)) <= 1e-6;
      const secondIsStart = magnitude3(subtract7(secondVertex.positionMm, circle.startMm)) <= 1e-6;
      const secondIsEnd = magnitude3(subtract7(secondVertex.positionMm, circle.endMm)) <= 1e-6;
      let startVertex2;
      let endVertex2;
      if (firstIsStart && secondIsEnd) [startVertex2, endVertex2] = [firstVertex, secondVertex];
      else if (secondIsStart && firstIsEnd) [startVertex2, endVertex2] = [secondVertex, firstVertex];
      else throw new Error(`Clearance circular arc ${edgeId} endpoint vertices do not match native arc trim`);
      for (const vertex of [startVertex2, endVertex2]) {
        const offset = dot8(subtract7(vertex.positionMm, planeOriginMm), planeNormal);
        if (Math.abs(offset - expectedOffsetMm) > 1e-6) throw new Error(`Clearance circular arc ${edgeId} is outside the parallel face plane`);
      }
      const referenceAxis = normalize8(circle.reference, "Clearance circle reference");
      const secondAxis = normalize8(cross8(edgeCheck.edge.normal, referenceAxis), "Clearance circle second axis");
      boundarySegments.push({
        id: edgeId,
        startVertexId: startVertex2.id,
        endVertexId: endVertex2.id,
        startPointMm: circle.startMm,
        endPointMm: circle.endMm,
        curve: {
          kind: "arc",
          centerMm: circle.centerMm,
          radiusMm: circle.radiusMm,
          normal: edgeCheck.edge.normal,
          reference: referenceAxis,
          secondAxis,
          startAngleRadians: edgeCheck.edge.startAngleRadians,
          sweepRadians: edgeCheck.edge.sweepRadians
        }
      });
      continue;
    }
    if (!edge.line) throw new Error("Exact parallel-face clearance supports straight edges and exact circular boundaries only");
    if (edge.vertexIds.length !== 2 || edge.vertexIds[0] === edge.vertexIds[1]) {
      throw new Error(`Clearance boundary edge ${edgeId} must have two distinct native endpoint vertices`);
    }
    const [start, end] = edge.vertexIds;
    const startVertex = vertexById.get(start);
    const endVertex = vertexById.get(end);
    if (!startVertex || !endVertex) throw new Error(`Clearance boundary edge ${edgeId} has unavailable native endpoint vertices`);
    if (![...startVertex.positionMm, ...endVertex.positionMm].every(Number.isFinite)) {
      throw new Error(`Clearance boundary edge ${edgeId} endpoint coordinates must be finite`);
    }
    const actualLengthMm = magnitude3(subtract7(endVertex.positionMm, startVertex.positionMm));
    if (!Number.isFinite(edge.lengthMm) || edge.lengthMm <= 0 || Math.abs(actualLengthMm - edge.lengthMm) > Math.max(1e-6, edge.lengthMm * 1e-9)) {
      throw new Error(`Clearance boundary edge ${edgeId} endpoint distance does not match its native length`);
    }
    for (const vertex of [startVertex, endVertex]) {
      const offset = dot8(subtract7(vertex.positionMm, planeOriginMm), planeNormal);
      if (Math.abs(offset - expectedOffsetMm) > 1e-6) throw new Error(`Clearance boundary edge ${edgeId} is outside the parallel face plane`);
    }
    boundarySegments.push({
      id: edgeId,
      startVertexId: start,
      endVertexId: end,
      startPointMm: startVertex.positionMm,
      endPointMm: endVertex.positionMm,
      curve: { kind: "line" }
    });
  }
  if (boundarySegments.length === 0 && circles.length === 0) throw new Error("Clearance face has no supported exact boundary geometry");
  const loops = boundarySegments.length === 0 ? [] : assembleFaceBoundaryLoops(boundarySegments);
  for (const loop of loops) {
    if (loop.length < 2) throw new Error("Clearance face boundary loops require at least two segments");
    let twiceArea = 0;
    for (const segment of loop) {
      if (segment.curve.kind === "line") {
        twiceArea += dot8(cross8(segment.startPointMm, segment.endPointMm), planeNormal);
      } else {
        twiceArea += dot8(
          add5(
            cross8(segment.curve.centerMm, subtract7(segment.endPointMm, segment.startPointMm)),
            scale7(cross8(segment.curve.reference, segment.curve.secondAxis), segment.curve.radiusMm ** 2 * segment.curve.sweepRadians)
          ),
          planeNormal
        );
      }
    }
    if (Math.abs(twiceArea) <= 2e-12) throw new Error("Clearance face boundary contains a zero-area loop");
  }
  return { loops, circles };
}
function planarRegionsIntersection(firstLoops, firstCircles, secondLoops, secondCircles) {
  const firstPrimitives = planarRegionPrimitives(firstLoops, firstCircles);
  const secondPrimitives = planarRegionPrimitives(secondLoops, secondCircles);
  for (const first of firstPrimitives) {
    for (const second of secondPrimitives) {
      const intersections = intersectPlanarPrimitives(first, second);
      if (intersections.length > 0) return intersections[0];
    }
  }
  const firstSamples = [...firstLoops.flatMap((loop) => loop.map(primitiveStartPoint)), ...firstCircles.map((circle) => [circle.center[0] + circle.radiusMm, circle.center[1]])];
  const secondSamples = [...secondLoops.flatMap((loop) => loop.map(primitiveStartPoint)), ...secondCircles.map((circle) => [circle.center[0] + circle.radiusMm, circle.center[1]])];
  for (const point of [...firstSamples, ...secondSamples]) {
    const firstContains = pointInsidePlanarRegion(point, firstLoops, firstCircles);
    const secondContains = pointInsidePlanarRegion(point, secondLoops, secondCircles);
    if (firstContains && secondContains) return point;
  }
  return null;
}
function pointInsidePlanarRegion(point, loops, circles) {
  let inside = loops.reduce((current, loop) => pointInsidePlanarLoop(point, loop) ? !current : current, false);
  for (const circle of circles) {
    if (Math.hypot(point[0] - circle.center[0], point[1] - circle.center[1]) <= circle.radiusMm + 1e-9) inside = !inside;
  }
  return inside;
}
function planarRegionPrimitives(loops, circles) {
  return [...loops.flat(), ...circles.map((circle) => ({ kind: "circle", ...circle }))];
}
function projectPlanarBoundaryLoops(loops, project2) {
  return loops.map((loop) => loop.map((segment) => {
    if (segment.curve.kind === "line") return { kind: "line", start: project2(segment.startPointMm), end: project2(segment.endPointMm) };
    const center = project2(segment.curve.centerMm);
    const projectedU = project2(add5(segment.curve.centerMm, segment.curve.reference));
    const projectedV = project2(add5(segment.curve.centerMm, segment.curve.secondAxis));
    return {
      kind: "arc",
      id: segment.id,
      center,
      radiusMm: segment.curve.radiusMm,
      axisU: [projectedU[0] - center[0], projectedU[1] - center[1]],
      axisV: [projectedV[0] - center[0], projectedV[1] - center[1]],
      startAngleRadians: segment.curve.startAngleRadians,
      sweepRadians: segment.curve.sweepRadians
    };
  }));
}
function primitiveStartPoint(primitive) {
  if (primitive.kind === "line") return primitive.start;
  return pointOnPlanarCircle(primitive, primitive.kind === "arc" ? primitive.startAngleRadians : 0);
}
function pointOnPlanarCircle(circle, angle) {
  const axisU = circle.kind === "arc" ? circle.axisU : [1, 0];
  const axisV = circle.kind === "arc" ? circle.axisV : [0, 1];
  return [
    circle.center[0] + circle.radiusMm * (axisU[0] * Math.cos(angle) + axisV[0] * Math.sin(angle)),
    circle.center[1] + circle.radiusMm * (axisU[1] * Math.cos(angle) + axisV[1] * Math.sin(angle))
  ];
}
function angleForPlanarCirclePoint(point, circle) {
  const relative = [point[0] - circle.center[0], point[1] - circle.center[1]];
  return Math.atan2(relative[0] * circle.axisV[0] + relative[1] * circle.axisV[1], relative[0] * circle.axisU[0] + relative[1] * circle.axisU[1]);
}
function arcParameterForPoint(point, arc) {
  const angle = angleForPlanarCirclePoint(point, arc);
  return circularArcParameter(angle, arc.startAngleRadians, arc.sweepRadians, 1e-9);
}
function pointOnPlanarPrimitive(point, primitive, toleranceMm = 1e-9) {
  if (primitive.kind === "line") {
    const delta = [primitive.end[0] - primitive.start[0], primitive.end[1] - primitive.start[1]];
    const lengthSquared = delta[0] ** 2 + delta[1] ** 2;
    const parameter = lengthSquared <= 1e-24 ? 0 : clamp(((point[0] - primitive.start[0]) * delta[0] + (point[1] - primitive.start[1]) * delta[1]) / lengthSquared, 0, 1);
    return Math.hypot(point[0] - primitive.start[0] - delta[0] * parameter, point[1] - primitive.start[1] - delta[1] * parameter) <= toleranceMm;
  }
  if (Math.abs(Math.hypot(point[0] - primitive.center[0], point[1] - primitive.center[1]) - primitive.radiusMm) > toleranceMm) return false;
  return primitive.kind === "circle" || arcParameterForPoint(point, primitive) !== null;
}
function pointInsidePlanarLoop(point, loop) {
  if (loop.some((primitive) => pointOnPlanarPrimitive(point, primitive))) return true;
  let crossings = 0;
  for (const primitive of loop) {
    if (primitive.kind === "line") {
      const [first, second] = [primitive.start, primitive.end];
      if (first[1] <= point[1] && point[1] < second[1] || second[1] <= point[1] && point[1] < first[1]) {
        const parameter = (point[1] - first[1]) / (second[1] - first[1]);
        if (first[0] + parameter * (second[0] - first[0]) > point[0]) crossings += 1;
      }
    } else if (primitive.kind === "arc") {
      crossings += planarArcRayCrossings(point, primitive);
    }
  }
  return crossings % 2 === 1;
}
function planarArcRayCrossings(point, arc) {
  const start = arc.startAngleRadians;
  const end = start + arc.sweepRadians;
  const lowerAngle = Math.min(start, end);
  const upperAngle = Math.max(start, end);
  const extremaBase = Math.atan2(arc.axisV[1], arc.axisU[1]);
  const breaks = [0, 1];
  for (let turn = -4; turn <= 4; turn += 1) {
    const extremum = extremaBase + turn * Math.PI;
    const parameter = (extremum - start) / arc.sweepRadians;
    if (extremum >= lowerAngle - 1e-12 && extremum <= upperAngle + 1e-12 && parameter > 1e-12 && parameter < 1 - 1e-12) breaks.push(parameter);
  }
  breaks.sort((first, second) => first - second);
  const pointAt = (parameter) => pointOnPlanarCircle(arc, start + arc.sweepRadians * parameter);
  let crossings = 0;
  for (let index = 0; index < breaks.length - 1; index += 1) {
    let lower = breaks[index];
    let upper = breaks[index + 1];
    const first = pointAt(lower);
    const second = pointAt(upper);
    const ascending = first[1] < second[1];
    if (!(ascending ? first[1] <= point[1] && point[1] < second[1] : second[1] <= point[1] && point[1] < first[1])) continue;
    for (let iteration = 0; iteration < 64; iteration += 1) {
      const middle = (lower + upper) / 2;
      if (pointAt(middle)[1] < point[1] === ascending) lower = middle;
      else upper = middle;
    }
    if (pointAt((lower + upper) / 2)[0] > point[0]) crossings += 1;
  }
  return crossings;
}
function intersectPlanarPrimitives(first, second) {
  if (first.kind === "line" && second.kind === "line") {
    const point = segmentIntersection2d(first.start, first.end, second.start, second.end);
    return point ? [point] : [];
  }
  if (first.kind === "line" && second.kind !== "line") {
    return lineCircleIntersections(first.start, first.end, second).filter((point) => pointOnPlanarPrimitive(point, second));
  }
  if (first.kind !== "line" && second.kind === "line") {
    return lineCircleIntersections(second.start, second.end, first).filter((point) => pointOnPlanarPrimitive(point, first));
  }
  return circleBoundaryIntersections(first, second);
}
function lineCircleIntersections(start, end, circle) {
  const direction = [end[0] - start[0], end[1] - start[1]];
  const relative = [start[0] - circle.center[0], start[1] - circle.center[1]];
  const a = direction[0] ** 2 + direction[1] ** 2;
  if (a <= 1e-24) return [];
  const b = 2 * (relative[0] * direction[0] + relative[1] * direction[1]);
  const c = relative[0] ** 2 + relative[1] ** 2 - circle.radiusMm ** 2;
  const discriminant = b * b - 4 * a * c;
  const tolerance = 1e-12 * Math.max(1, b * b, Math.abs(4 * a * c));
  if (discriminant < -tolerance) return [];
  const root = Math.sqrt(Math.max(0, discriminant));
  const parameters = root <= 1e-12 ? [-b / (2 * a)] : [(-b - root) / (2 * a), (-b + root) / (2 * a)];
  return parameters.filter((parameter) => parameter >= -1e-9 && parameter <= 1 + 1e-9).map((parameter) => [start[0] + clamp(parameter, 0, 1) * direction[0], start[1] + clamp(parameter, 0, 1) * direction[1]]);
}
function circleCircleIntersections(first, second) {
  const delta = [second.center[0] - first.center[0], second.center[1] - first.center[1]];
  const distance4 = Math.hypot(...delta);
  if (distance4 <= 1e-12) {
    return Math.abs(first.radiusMm - second.radiusMm) <= 1e-9 ? [[first.center[0] + first.radiusMm, first.center[1]]] : [];
  }
  if (distance4 > first.radiusMm + second.radiusMm + 1e-9 || distance4 < Math.abs(first.radiusMm - second.radiusMm) - 1e-9) return [];
  const along = (first.radiusMm ** 2 - second.radiusMm ** 2 + distance4 ** 2) / (2 * distance4);
  const height = Math.sqrt(Math.max(0, first.radiusMm ** 2 - along ** 2));
  const axis = [delta[0] / distance4, delta[1] / distance4];
  const base = [first.center[0] + axis[0] * along, first.center[1] + axis[1] * along];
  const perpendicular = [-axis[1], axis[0]];
  const firstPoint = [base[0] + perpendicular[0] * height, base[1] + perpendicular[1] * height];
  if (height <= 1e-12) return [firstPoint];
  return [firstPoint, [base[0] - perpendicular[0] * height, base[1] - perpendicular[1] * height]];
}
function circleBoundaryIntersections(first, second) {
  const points = circleCircleIntersections(first, second);
  if (Math.hypot(first.center[0] - second.center[0], first.center[1] - second.center[1]) <= 1e-12 && Math.abs(first.radiusMm - second.radiusMm) <= 1e-9) {
    points.push(primitiveStartPoint(first), primitiveStartPoint(second));
  }
  return points.filter((point, index) => pointOnPlanarPrimitive(point, first) && pointOnPlanarPrimitive(point, second) && points.findIndex((candidate) => Math.hypot(candidate[0] - point[0], candidate[1] - point[1]) <= 1e-9) === index);
}
function segmentIntersection2d(firstStart, firstEnd, secondStart, secondEnd) {
  const orientation = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const onSegment = (point, start, end) => point[0] >= Math.min(start[0], end[0]) - 1e-9 && point[0] <= Math.max(start[0], end[0]) + 1e-9 && point[1] >= Math.min(start[1], end[1]) - 1e-9 && point[1] <= Math.max(start[1], end[1]) + 1e-9;
  const firstSecondStart = orientation(firstStart, firstEnd, secondStart);
  const firstSecondEnd = orientation(firstStart, firstEnd, secondEnd);
  const secondFirstStart = orientation(secondStart, secondEnd, firstStart);
  const secondFirstEnd = orientation(secondStart, secondEnd, firstEnd);
  if (firstSecondStart * firstSecondEnd > 1e-18 || secondFirstStart * secondFirstEnd > 1e-18) return null;
  for (const point of [firstStart, firstEnd, secondStart, secondEnd]) {
    if (Math.abs(orientation(firstStart, firstEnd, point)) <= 1e-9 && onSegment(point, firstStart, firstEnd) && Math.abs(orientation(secondStart, secondEnd, point)) <= 1e-9 && onSegment(point, secondStart, secondEnd)) return point;
  }
  const firstDirection = [firstEnd[0] - firstStart[0], firstEnd[1] - firstStart[1]];
  const secondDirection = [secondEnd[0] - secondStart[0], secondEnd[1] - secondStart[1]];
  const denominator = firstDirection[0] * secondDirection[1] - firstDirection[1] * secondDirection[0];
  if (Math.abs(denominator) <= 1e-18) return null;
  const offset = [secondStart[0] - firstStart[0], secondStart[1] - firstStart[1]];
  const parameter = (offset[0] * secondDirection[1] - offset[1] * secondDirection[0]) / denominator;
  return [firstStart[0] + parameter * firstDirection[0], firstStart[1] + parameter * firstDirection[1]];
}
function closestPlanarRegionBoundaries(firstLoops, firstCircles, secondLoops, secondCircles) {
  let closest;
  const firstPrimitives = planarRegionPrimitives(firstLoops, firstCircles);
  const secondPrimitives = planarRegionPrimitives(secondLoops, secondCircles);
  for (const first of firstPrimitives) {
    for (const second of secondPrimitives) {
      const candidate = closestPlanarPrimitives(first, second);
      if (!closest || candidate.distanceMm < closest.distanceMm) closest = candidate;
    }
  }
  if (!closest) throw new Error("Clearance face boundaries did not contain measurable geometry");
  return closest;
}
function closestPlanarPrimitives(first, second) {
  if (first.kind === "line" && second.kind === "line") {
    const firstDelta = [first.end[0] - first.start[0], first.end[1] - first.start[1]];
    const secondDelta = [second.end[0] - second.start[0], second.end[1] - second.start[1]];
    const firstLengthMm = Math.hypot(...firstDelta);
    const secondLengthMm = Math.hypot(...secondDelta);
    const result = closestLinearSegments(
      [(first.start[0] + first.end[0]) / 2, (first.start[1] + first.end[1]) / 2, 0],
      [firstDelta[0] / firstLengthMm, firstDelta[1] / firstLengthMm, 0],
      firstLengthMm,
      [(second.start[0] + second.end[0]) / 2, (second.start[1] + second.end[1]) / 2, 0],
      [secondDelta[0] / secondLengthMm, secondDelta[1] / secondLengthMm, 0],
      secondLengthMm
    );
    return { distanceMm: result.distanceMm, first: [result.firstPointMm[0], result.firstPointMm[1]], second: [result.secondPointMm[0], result.secondPointMm[1]] };
  }
  if (first.kind === "line" && second.kind !== "line") return closestLineToCircularBoundary(first, second);
  if (first.kind !== "line" && second.kind === "line") {
    const result = closestLineToCircularBoundary(second, first);
    return { distanceMm: result.distanceMm, first: result.second, second: result.first };
  }
  return closestCircularBoundaries(first, second);
}
function closestLineToCircularBoundary(line, circle) {
  const delta = [line.end[0] - line.start[0], line.end[1] - line.start[1]];
  const lengthSquared = delta[0] ** 2 + delta[1] ** 2;
  const projectToLine = (point) => {
    const parameter = lengthSquared <= 1e-24 ? 0 : clamp(((point[0] - line.start[0]) * delta[0] + (point[1] - line.start[1]) * delta[1]) / lengthSquared, 0, 1);
    return [line.start[0] + delta[0] * parameter, line.start[1] + delta[1] * parameter];
  };
  const candidates = [];
  const addCandidate = (linePoint, circlePoint) => {
    candidates.push({ distanceMm: Math.hypot(linePoint[0] - circlePoint[0], linePoint[1] - circlePoint[1]), first: linePoint, second: circlePoint });
  };
  for (const linePoint of [line.start, line.end, projectToLine(circle.center)]) {
    addCandidate(linePoint, closestPointOnCircularBoundary(linePoint, circle));
  }
  for (const circlePoint of circularBoundaryEndpoints(circle)) addCandidate(projectToLine(circlePoint), circlePoint);
  return candidates.reduce((best, candidate) => candidate.distanceMm < best.distanceMm ? candidate : best);
}
function closestCircularBoundaries(first, second) {
  const delta = [second.center[0] - first.center[0], second.center[1] - first.center[1]];
  const centerDistance = Math.hypot(...delta);
  const axis = centerDistance <= 1e-12 ? [1, 0] : [delta[0] / centerDistance, delta[1] / centerDistance];
  const candidates = [];
  const addCandidate = (firstPoint, secondPoint) => {
    candidates.push({ distanceMm: Math.hypot(firstPoint[0] - secondPoint[0], firstPoint[1] - secondPoint[1]), first: firstPoint, second: secondPoint });
  };
  for (const firstPoint of circularBoundaryEndpoints(first)) addCandidate(firstPoint, closestPointOnCircularBoundary(firstPoint, second));
  for (const secondPoint of circularBoundaryEndpoints(second)) addCandidate(closestPointOnCircularBoundary(secondPoint, first), secondPoint);
  const directions = centerDistance <= 1e-12 ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : [axis, [-axis[0], -axis[1]]];
  for (const direction of directions) {
    const firstPoint = pointOnCircularBoundaryDirection(first, direction);
    if (firstPoint) addCandidate(firstPoint, closestPointOnCircularBoundary(firstPoint, second));
    const secondPoint = pointOnCircularBoundaryDirection(second, direction);
    if (secondPoint) addCandidate(closestPointOnCircularBoundary(secondPoint, first), secondPoint);
  }
  return candidates.reduce((best, candidate) => candidate.distanceMm < best.distanceMm ? candidate : best);
}
function circularBoundaryEndpoints(circle) {
  if (circle.kind === "circle") return [];
  return [
    pointOnPlanarCircle(circle, circle.startAngleRadians),
    pointOnPlanarCircle(circle, circle.startAngleRadians + circle.sweepRadians)
  ];
}
function pointOnCircularBoundaryDirection(circle, direction) {
  if (circle.kind === "circle") return [circle.center[0] + direction[0] * circle.radiusMm, circle.center[1] + direction[1] * circle.radiusMm];
  const angle = angleForPlanarCirclePoint([circle.center[0] + direction[0], circle.center[1] + direction[1]], circle);
  return circularArcParameter(angle, circle.startAngleRadians, circle.sweepRadians, 1e-9) === null ? null : pointOnPlanarCircle(circle, angle);
}
function closestPointOnCircularBoundary(point, circle) {
  const delta = [point[0] - circle.center[0], point[1] - circle.center[1]];
  const radialLength = Math.hypot(...delta);
  const direction = radialLength <= 1e-12 ? [1, 0] : [delta[0] / radialLength, delta[1] / radialLength];
  const radialPoint = pointOnCircularBoundaryDirection(circle, direction);
  if (radialPoint) return radialPoint;
  const endpoints = circularBoundaryEndpoints(circle);
  return endpoints.reduce((best, candidate) => Math.hypot(point[0] - candidate[0], point[1] - candidate[1]) < Math.hypot(point[0] - best[0], point[1] - best[1]) ? candidate : best);
}
function orientFaceBoundarySegment(segment, startVertexId) {
  if (segment.startVertexId === startVertexId) return segment;
  if (segment.endVertexId !== startVertexId) throw new Error(`Measurement face boundary edge ${segment.id} is disconnected from its loop`);
  const curve = segment.curve.kind === "line" ? segment.curve : {
    ...segment.curve,
    startAngleRadians: segment.curve.startAngleRadians + segment.curve.sweepRadians,
    sweepRadians: -segment.curve.sweepRadians
  };
  return {
    ...segment,
    startVertexId: segment.endVertexId,
    endVertexId: segment.startVertexId,
    startPointMm: segment.endPointMm,
    endPointMm: segment.startPointMm,
    curve
  };
}
function pointInsideFaceBoundaryLoop(point, loop, project2) {
  if (loop.every((segment) => segment.curve.kind === "line")) {
    return pointInsidePolygon(point, loop.map((segment) => project2(segment.startPointMm)));
  }
  let crossings = 0;
  for (const segment of loop) {
    if (segment.curve.kind === "line") {
      const first = project2(segment.startPointMm);
      const second = project2(segment.endPointMm);
      if (first[1] <= point[1] && point[1] < second[1] || second[1] <= point[1] && point[1] < first[1]) {
        const parameter = (point[1] - first[1]) / (second[1] - first[1]);
        if (first[0] + parameter * (second[0] - first[0]) > point[0]) crossings += 1;
      }
      continue;
    }
    crossings += arcRayCrossings(point, segment, project2);
  }
  return crossings % 2 === 1;
}
function arcRayCrossings(point, segment, project2) {
  if (segment.curve.kind !== "arc") throw new Error("Expected an exact circular arc boundary segment");
  const curve = segment.curve;
  const start = curve.startAngleRadians;
  const end = start + curve.sweepRadians;
  const lowerAngle = Math.min(start, end);
  const upperAngle = Math.max(start, end);
  const breaks = [0, 1];
  const firstExtremumIndex = Math.ceil((lowerAngle - Math.PI / 2) / Math.PI);
  const lastExtremumIndex = Math.floor((upperAngle - Math.PI / 2) / Math.PI);
  for (let index = firstExtremumIndex; index <= lastExtremumIndex; index += 1) {
    const parameter = (Math.PI / 2 + index * Math.PI - start) / curve.sweepRadians;
    if (parameter > 1e-12 && parameter < 1 - 1e-12) breaks.push(parameter);
  }
  breaks.sort((first, second) => first - second);
  const pointAt = (parameter) => {
    const angle = start + curve.sweepRadians * parameter;
    const radialDirection = add5(scale7(curve.reference, Math.cos(angle)), scale7(curve.secondAxis, Math.sin(angle)));
    return project2(add5(curve.centerMm, scale7(radialDirection, curve.radiusMm)));
  };
  let crossings = 0;
  for (let index = 0; index < breaks.length - 1; index += 1) {
    const firstParameter = breaks[index];
    const secondParameter = breaks[index + 1];
    const first = pointAt(firstParameter);
    const second = pointAt(secondParameter);
    const ascending = first[1] < second[1];
    const crossesRay = ascending ? first[1] <= point[1] && point[1] < second[1] : second[1] <= point[1] && point[1] < first[1];
    if (!crossesRay) continue;
    let lower = firstParameter;
    let upper = secondParameter;
    for (let iteration = 0; iteration < 64; iteration += 1) {
      const middle = (lower + upper) / 2;
      const middleY = pointAt(middle)[1];
      if (middleY < point[1] === ascending) lower = middle;
      else upper = middle;
    }
    if (pointAt((lower + upper) / 2)[0] > point[0]) crossings += 1;
  }
  return crossings;
}
function pointInsidePolygon(point, polygon) {
  let inside = false;
  for (let index = 0, previous = polygon.length - 1; index < polygon.length; previous = index, index += 1) {
    const [x, y] = point;
    const [x1, y1] = polygon[index];
    const [x2, y2] = polygon[previous];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lengthSquared = dx * dx + dy * dy;
    const projection = lengthSquared === 0 ? 0 : clamp(((x - x1) * dx + (y - y1) * dy) / lengthSquared, 0, 1);
    if (Math.hypot(x - (x1 + projection * dx), y - (y1 + projection * dy)) <= 1e-9) return true;
    const crossesRay = y1 > y !== y2 > y && x < (x2 - x1) * (y - y1) / (y2 - y1) + x1;
    if (crossesRay) inside = !inside;
  }
  return inside;
}
function pointMeasurementSource(first, second) {
  if (first.type === "coordinates" && second.type === "coordinates") return "explicit-coordinates";
  if (first.type === "coordinates" || second.type === "coordinates") return "native-brep-and-explicit-coordinates";
  return "native-brep";
}
function measurePlanarFaces(state, first, second, revision, angularToleranceDeg = 0.01) {
  requireRevision(state, revision);
  requirePositiveFinite(angularToleranceDeg, "angularToleranceDeg");
  const firstFace = requireFace(state, first);
  const secondFace = requireFace(state, second);
  if (!firstFace.planar || !secondFace.planar) throw new Error("Both measurement faces must be planar");
  const firstNormal = normalize8(firstFace.normal, "First face normal");
  const secondNormal = normalize8(secondFace.normal, "Second face normal");
  const normalAngleDeg = radiansToDegrees(Math.acos(clamp(dot8(firstNormal, secondNormal), -1, 1)));
  const planeAngleDeg = Math.min(normalAngleDeg, 180 - normalAngleDeg);
  const parallel = planeAngleDeg <= angularToleranceDeg;
  const signedSeparationMm = parallel ? dot8(subtract7(secondFace.centerMm, firstFace.centerMm), firstNormal) : null;
  return {
    documentToken: state.documentToken,
    revision: state.revision,
    measurementSource: "native-brep",
    first: { ...first, pointMm: firstFace.centerMm, normal: firstNormal },
    second: { ...second, pointMm: secondFace.centerMm, normal: secondNormal },
    normalAngleDeg,
    planeAngleDeg,
    parallel,
    separationKind: parallel ? "supporting-planes" : null,
    signedSeparationMm,
    separationMm: signedSeparationMm === null ? null : Math.abs(signedSeparationMm)
  };
}
function measureParallelPlanarFaceClearance(state, first, second, revision) {
  requireRevision(state, revision);
  const firstFace = requireFace(state, first);
  const secondFace = requireFace(state, second);
  if (!firstFace.planar || !secondFace.planar) throw new Error("Both clearance faces must be planar");
  if (![...firstFace.centerMm, ...secondFace.centerMm].every(Number.isFinite)) throw new Error("Clearance face centers must contain finite coordinates");
  const firstNormal = normalize8(firstFace.normal, "First clearance face normal");
  const secondNormal = normalize8(secondFace.normal, "Second clearance face normal");
  const normalAngleDeg = radiansToDegrees(Math.acos(clamp(dot8(firstNormal, secondNormal), -1, 1)));
  const planeAngleDeg = Math.min(normalAngleDeg, 180 - normalAngleDeg);
  if (planeAngleDeg > 1e-7) throw new Error("Exact trimmed-face clearance currently requires parallel planar faces");
  const firstRegion = readPlanarFaceRegion(state, first, firstFace.centerMm, firstNormal);
  const signedPlaneGapMm = dot8(subtract7(secondFace.centerMm, firstFace.centerMm), firstNormal);
  const secondRegion = readPlanarFaceRegion(state, second, firstFace.centerMm, firstNormal, signedPlaneGapMm);
  const xReference = Math.abs(firstNormal[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0];
  const xAxis = normalize8(cross8(xReference, firstNormal), "Clearance projection X axis");
  const yAxis = cross8(firstNormal, xAxis);
  const project2 = (pointMm) => {
    const relative = subtract7(pointMm, firstFace.centerMm);
    return [dot8(relative, xAxis), dot8(relative, yAxis)];
  };
  const firstLoops = projectPlanarBoundaryLoops(firstRegion.loops, project2);
  const secondLoops = projectPlanarBoundaryLoops(secondRegion.loops, project2);
  const firstCircles = firstRegion.circles.map((circle) => ({ id: circle.id, center: project2(circle.centerMm), radiusMm: circle.radiusMm }));
  const secondCircles = secondRegion.circles.map((circle) => ({ id: circle.id, center: project2(circle.centerMm), radiusMm: circle.radiusMm }));
  const intersection = planarRegionsIntersection(firstLoops, firstCircles, secondLoops, secondCircles);
  let inPlaneClearanceMm;
  let firstPlanePoint;
  let secondPlanePoint;
  if (intersection) {
    inPlaneClearanceMm = 0;
    firstPlanePoint = intersection;
    secondPlanePoint = intersection;
  } else {
    const closest = closestPlanarRegionBoundaries(firstLoops, firstCircles, secondLoops, secondCircles);
    inPlaneClearanceMm = closest.distanceMm;
    firstPlanePoint = closest.first;
    secondPlanePoint = closest.second;
  }
  const toWorld = (point, offsetMm) => add5(
    add5(firstFace.centerMm, add5(scale7(xAxis, point[0]), scale7(yAxis, point[1]))),
    scale7(firstNormal, offsetMm)
  );
  const parallelPlaneGapMm = Math.abs(signedPlaneGapMm);
  return {
    documentToken: state.documentToken,
    revision: state.revision,
    measurementSource: "native-brep",
    method: "parallel-planar-exact-trimmed-regions",
    exact: true,
    status: "measured",
    first,
    second,
    normalAngleDeg,
    parallelPlaneGapMm,
    inPlaneClearanceMm,
    minimumDistanceMm: Math.hypot(parallelPlaneGapMm, inPlaneClearanceMm),
    closestPointsMm: {
      first: toWorld(firstPlanePoint, 0),
      second: toWorld(secondPlanePoint, signedPlaneGapMm)
    }
  };
}
function measureNonparallelPlanarPolygonFaceClearance(state, first, second, revision) {
  requireRevision(state, revision);
  const firstFace = requireFace(state, first);
  const secondFace = requireFace(state, second);
  if (!firstFace.planar || !secondFace.planar) throw new Error("Both clearance faces must be planar");
  const firstNormal = normalize8(firstFace.normal, "First clearance face normal");
  const secondNormal = normalize8(secondFace.normal, "Second clearance face normal");
  const normalAngleDeg = radiansToDegrees(Math.acos(clamp(dot8(firstNormal, secondNormal), -1, 1)));
  const planeAngleDeg = Math.min(normalAngleDeg, 180 - normalAngleDeg);
  if (planeAngleDeg <= 1e-7) throw new Error("Nonparallel polygon clearance requires nonparallel planar faces");
  const firstRegion = readPlanarFaceRegion(state, first, firstFace.centerMm, firstNormal);
  const secondRegion = readPlanarFaceRegion(state, second, secondFace.centerMm, secondNormal);
  if (firstRegion.circles.length > 0 || secondRegion.circles.length > 0 || firstRegion.loops.length === 0 || secondRegion.loops.length === 0 || [...firstRegion.loops, ...secondRegion.loops].some((loops) => loops.some((segment) => segment.curve.kind !== "line"))) {
    throw new Error("Nonparallel polygon clearance supports straight-edged planar face regions; circular boundaries are unsupported");
  }
  const measured = measureNonparallelPolygonClearance(
    firstRegion.loops.map((loop) => loop.map((segment) => segment.startPointMm)),
    secondRegion.loops.map((loop) => loop.map((segment) => segment.startPointMm))
  );
  return {
    documentToken: state.documentToken,
    revision: state.revision,
    measurementSource: "native-brep",
    method: "nonparallel-planar-polygon-regions",
    exact: true,
    status: "measured",
    first,
    second,
    normalAngleDeg,
    minimumDistanceMm: measured.distanceMm,
    closestPointsMm: { first: measured.first, second: measured.second }
  };
}
function measureLinearEdges(state, first, second, revision, angularToleranceDeg = 0.01) {
  requireRevision(state, revision);
  requirePositiveFinite(angularToleranceDeg, "angularToleranceDeg");
  const firstEdge = requireEdge(state, first);
  const secondEdge = requireEdge(state, second);
  if (!firstEdge.line || !secondEdge.line) throw new Error("Both measurement edges must be linear");
  const firstDirection = normalize8(firstEdge.tangent, "First edge direction");
  const secondDirection = normalize8(secondEdge.tangent, "Second edge direction");
  const directionAngleDeg = radiansToDegrees(Math.acos(clamp(dot8(firstDirection, secondDirection), -1, 1)));
  const lineAngleDeg = Math.min(directionAngleDeg, 180 - directionAngleDeg);
  const parallel = lineAngleDeg <= angularToleranceDeg;
  const betweenCenters = subtract7(secondEdge.centerMm, firstEdge.centerMm);
  const crossDirection = cross8(firstDirection, secondDirection);
  const crossMagnitude = magnitude3(crossDirection);
  const supportingLineDistanceMm = parallel ? magnitude3(cross8(betweenCenters, firstDirection)) : Math.abs(dot8(betweenCenters, crossDirection)) / crossMagnitude;
  const finiteSegment = closestLinearSegments(firstEdge.centerMm, firstDirection, firstEdge.lengthMm, secondEdge.centerMm, secondDirection, secondEdge.lengthMm);
  return {
    documentToken: state.documentToken,
    revision: state.revision,
    measurementSource: "native-brep",
    first: { ...first, pointMm: firstEdge.centerMm, direction: firstDirection, lengthMm: firstEdge.lengthMm },
    second: { ...second, pointMm: secondEdge.centerMm, direction: secondDirection, lengthMm: secondEdge.lengthMm },
    directionAngleDeg,
    lineAngleDeg,
    parallel,
    perpendicular: Math.abs(lineAngleDeg - 90) <= angularToleranceDeg,
    supportingLineDistanceMm,
    finiteSegmentDistanceMm: finiteSegment.distanceMm,
    closestPointsMm: { first: finiteSegment.firstPointMm, second: finiteSegment.secondPointMm }
  };
}
function closestLinearSegments(firstCenter, firstDirection, firstLengthMm, secondCenter, secondDirection, secondLengthMm) {
  if (!Number.isFinite(firstLengthMm) || firstLengthMm <= 0 || !Number.isFinite(secondLengthMm) || secondLengthMm <= 0) {
    throw new Error("Linear edge lengths must be positive and finite");
  }
  const firstVector = scale7(firstDirection, firstLengthMm);
  const secondVector = scale7(secondDirection, secondLengthMm);
  const firstStart = subtract7(firstCenter, scale7(firstVector, 0.5));
  const secondStart = subtract7(secondCenter, scale7(secondVector, 0.5));
  const offset = subtract7(firstStart, secondStart);
  const a = dot8(firstVector, firstVector);
  const b = dot8(firstVector, secondVector);
  const c = dot8(secondVector, secondVector);
  const d = dot8(firstVector, offset);
  const e = dot8(secondVector, offset);
  const candidates = [];
  const addCandidate = (s, t) => {
    const firstPoint = add5(firstStart, scale7(firstVector, s));
    const secondPoint = add5(secondStart, scale7(secondVector, t));
    const delta = subtract7(firstPoint, secondPoint);
    candidates.push({ s, t, distanceSquared: dot8(delta, delta) });
  };
  addCandidate(0, clamp(e / c, 0, 1));
  addCandidate(1, clamp((e + b) / c, 0, 1));
  addCandidate(clamp(-d / a, 0, 1), 0);
  addCandidate(clamp((b - d) / a, 0, 1), 1);
  const determinant2 = a * c - b * b;
  if (determinant2 > Number.EPSILON * a * c * 16) {
    const s = (b * e - c * d) / determinant2;
    const t = (a * e - b * d) / determinant2;
    if (s >= 0 && s <= 1 && t >= 0 && t <= 1) addCandidate(s, t);
  }
  let closest = candidates[0];
  for (const candidate of candidates.slice(1)) {
    if (candidate.distanceSquared < closest.distanceSquared) closest = candidate;
  }
  return {
    distanceMm: Math.sqrt(closest.distanceSquared),
    firstPointMm: add5(firstStart, scale7(firstVector, closest.s)),
    secondPointMm: add5(secondStart, scale7(secondVector, closest.t))
  };
}
function measureFastenerGripStack(state, layers, axis, revision, angularToleranceDeg = 0.01) {
  requireRevision(state, revision);
  requirePositiveFinite(angularToleranceDeg, "angularToleranceDeg");
  if (layers.length < 1 || layers.length > 64) throw new Error("Fastener grip stack requires between 1 and 64 layers");
  if (new Set(layers.map((layer) => layer.id)).size !== layers.length) throw new Error("Fastener grip layer IDs must be unique");
  const facePairKeys = layers.map((layer) => `${layer.first.bodyId}:${[layer.first.faceId, layer.second.faceId].sort().join(":")}`);
  if (new Set(facePairKeys).size !== facePairKeys.length) throw new Error("Fastener grip face pairs must be unique");
  const normalizedAxis = normalize8(axis, "Fastener axis");
  const measuredLayers = layers.map((layer) => {
    if (!layer.id.trim()) throw new Error("Fastener grip layer ID must not be empty");
    if (layer.first.bodyId !== layer.second.bodyId) throw new Error(`Fastener grip layer ${layer.id} faces must belong to the same body`);
    if (layer.first.faceId === layer.second.faceId) throw new Error(`Fastener grip layer ${layer.id} requires two different faces`);
    const body = state.bodies.find((candidate) => candidate.id === layer.first.bodyId);
    if (!body) throw new Error(`Unknown current body ID: ${layer.first.bodyId}`);
    if (body.type !== "Solid") throw new Error(`Fastener grip layer ${layer.id} body must be a Solid`);
    const measurement = measurePlanarFaces(state, layer.first, layer.second, revision, angularToleranceDeg);
    if (!measurement.parallel || measurement.separationMm === null) throw new Error(`Fastener grip layer ${layer.id} faces must be parallel`);
    for (const [position, face] of [["first", measurement.first], ["second", measurement.second]]) {
      const alignment = Math.abs(dot8(face.normal, normalizedAxis));
      const angleDeg = radiansToDegrees(Math.acos(clamp(alignment, -1, 1)));
      if (angleDeg > angularToleranceDeg) throw new Error(`Fastener grip layer ${layer.id} ${position} face normal must align with the fastener axis`);
    }
    if (measurement.separationMm <= 1e-9) throw new Error(`Fastener grip layer ${layer.id} thickness must be positive`);
    return {
      id: layer.id,
      bodyId: body.id,
      bodyVersionId: body.versionId,
      first: measurement.first,
      second: measurement.second,
      thicknessMm: measurement.separationMm
    };
  });
  const gripItems = measuredLayers.map(({ id, thicknessMm }) => ({ id, thicknessMm }));
  return {
    documentToken: state.documentToken,
    revision: state.revision,
    measurementSource: "native-brep-planar-faces",
    axis: normalizedAxis,
    layers: measuredLayers,
    gripItems,
    totalGripMm: gripItems.reduce((total, item) => total + item.thicknessMm, 0)
  };
}
function resolveMeasurementPoint(state, reference) {
  if (reference.type === "coordinates") {
    if (!reference.pointMm.every(Number.isFinite)) throw new Error("Measurement coordinates must be finite");
    return [...reference.pointMm];
  }
  const body = state.bodies.find((candidate) => candidate.id === reference.bodyId);
  if (!body) throw new Error(`Unknown current body ID: ${reference.bodyId}`);
  if (reference.type === "vertex") {
    const vertex = body.vertices?.find((candidate) => candidate.id === reference.vertexId);
    if (!vertex) throw new Error(`Unknown current vertex ID ${reference.vertexId} on body ${reference.bodyId}`);
    return [...vertex.positionMm];
  }
  if (reference.type === "edge-midpoint") {
    const edge = body.edges.find((candidate) => candidate.id === reference.edgeId);
    if (!edge) throw new Error(`Unknown current edge ID ${reference.edgeId} on body ${reference.bodyId}`);
    return [...edge.centerMm];
  }
  const face = body.faces.find((candidate) => candidate.id === reference.faceId);
  if (!face) throw new Error(`Unknown current face ID ${reference.faceId} on body ${reference.bodyId}`);
  return [...face.centerMm];
}
function requireFace(state, reference) {
  const face = state.bodies.find((body) => body.id === reference.bodyId)?.faces.find((candidate) => candidate.id === reference.faceId);
  if (!face) throw new Error(`Unknown current face ID ${reference.faceId} on body ${reference.bodyId}`);
  return face;
}
function requireEdge(state, reference) {
  const edge = state.bodies.find((body) => body.id === reference.bodyId)?.edges.find((candidate) => candidate.id === reference.edgeId);
  if (!edge) throw new Error(`Unknown current edge ID ${reference.edgeId} on body ${reference.bodyId}`);
  return edge;
}
function requireRevision(state, revision) {
  if (state.revision !== revision) {
    throw new Error(`Stale reference: expected revision ${revision}, current revision is ${state.revision}`);
  }
}
function requirePositiveFinite(value, name) {
  if (!Number.isFinite(value) || value <= 0) throw new Error(`${name} must be a positive finite number`);
}
function subtract7(left, right) {
  return [left[0] - right[0], left[1] - right[1], left[2] - right[2]];
}
function add5(left, right) {
  return [left[0] + right[0], left[1] + right[1], left[2] + right[2]];
}
function scale7(vector, factor) {
  return [vector[0] * factor, vector[1] * factor, vector[2] * factor];
}
function dot8(left, right) {
  return left[0] * right[0] + left[1] * right[1] + left[2] * right[2];
}
function cross8(left, right) {
  return [
    left[1] * right[2] - left[2] * right[1],
    left[2] * right[0] - left[0] * right[2],
    left[0] * right[1] - left[1] * right[0]
  ];
}
function magnitude3(vector) {
  return Math.hypot(vector[0], vector[1], vector[2]);
}
function normalize8(vector, description) {
  const length = magnitude3(vector);
  if (!Number.isFinite(length) || length <= 1e-12) throw new Error(`${description} is unavailable`);
  return [vector[0] / length, vector[1] / length, vector[2] / length];
}
function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}
function positiveAngle(angle) {
  const turn = 2 * Math.PI;
  return (angle % turn + turn) % turn;
}
function circularArcParameter(angle, startAngle, sweepRadians, tolerance) {
  const distanceAlongSweep = sweepRadians > 0 ? positiveAngle(angle - startAngle) : positiveAngle(startAngle - angle);
  const sweepMagnitude = Math.abs(sweepRadians);
  if (distanceAlongSweep > sweepMagnitude + tolerance) return null;
  return clamp(distanceAlongSweep / sweepMagnitude, 0, 1);
}
function validateCirclePoint(positionMm, centerMm, normal, radiusMm, label) {
  const relative = subtract7(positionMm, centerMm);
  const axial = dot8(relative, normal);
  const inPlane = subtract7(relative, scale7(normal, axial));
  if (Math.abs(axial) > 1e-6 || Math.abs(magnitude3(inPlane) - radiusMm) > 1e-6) {
    throw new Error(`Measurement circle ${label} does not lie on its reported exact circle`);
  }
  return inPlane;
}
function circleAngle(radial, reference, secondAxis) {
  return Math.atan2(dot8(radial, secondAxis), dot8(radial, reference));
}
function radiansToDegrees(value) {
  return value * 180 / Math.PI;
}

// work/adapter/src/plasticity/three-mf.ts
var import_node_zlib = require("node:zlib");
var MAX_THREE_MF_ARCHIVE_BYTES = 1024 * 1024 * 1024;
var MAX_REFERENCE_THREE_MF_ARCHIVE_BYTES = 64 * 1024 * 1024;
var MAX_MODEL_XML_BYTES = 256 * 1024 * 1024;
var MAX_REFERENCE_THREE_MF_ENTRY_BYTES = 128 * 1024 * 1024;
var MAX_REFERENCE_THREE_MF_TOTAL_EXPANDED_BYTES = 256 * 1024 * 1024;
var MAX_THREE_MF_ENTRIES = 4096;
var REQUIRED_PARTS = ["[Content_Types].xml", "_rels/.rels", "3D/3dmodel.model"];
var UNIT_TO_MILLIMETERS = { micron: 1e-3, millimeter: 1, centimeter: 10, inch: 25.4, foot: 304.8, meter: 1e3 };
function validateThreeMfArchive(data) {
  return validateThreeMf(data, { maxArchiveBytes: MAX_THREE_MF_ARCHIVE_BYTES, requireMeter: true, verifyAllEntries: false });
}
function validateReferenceThreeMfArchive(data) {
  return validateThreeMf(data, {
    maxArchiveBytes: MAX_REFERENCE_THREE_MF_ARCHIVE_BYTES,
    maxEntryBytes: MAX_REFERENCE_THREE_MF_ENTRY_BYTES,
    maxExpandedBytes: MAX_REFERENCE_THREE_MF_TOTAL_EXPANDED_BYTES,
    requireMeter: false,
    verifyAllEntries: true
  });
}
function validateThreeMf(data, options) {
  if (data.length === 0 || data.length > options.maxArchiveBytes) {
    throw new Error(`3MF archive must be nonempty and at most ${options.maxArchiveBytes} bytes`);
  }
  const entries = readCentralDirectory(data, options);
  if (options.verifyAllEntries) {
    for (const entry of entries.values()) readZipEntry(data, entry, options.maxEntryBytes ?? MAX_REFERENCE_THREE_MF_ENTRY_BYTES);
  }
  for (const name of REQUIRED_PARTS) {
    if (!entries.has(name)) throw new Error(`Plasticity 3MF is missing required OPC part ${name}`);
  }
  const contentTypes = extractXmlEntry(data, entries.get("[Content_Types].xml"), 1024 * 1024, options.verifyAllEntries);
  if (!contentTypes.includes("application/vnd.ms-package.3dmanufacturing-3dmodel+xml")) {
    throw new Error("Plasticity 3MF has no model content type");
  }
  const relationships = extractXmlEntry(data, entries.get("_rels/.rels"), 1024 * 1024, options.verifyAllEntries);
  if (!/Target\s*=\s*["']\/?3D\/3dmodel\.model["']/iu.test(relationships)) {
    throw new Error("Plasticity 3MF package relationship does not target 3D/3dmodel.model");
  }
  const model = extractXmlEntry(data, entries.get("3D/3dmodel.model"), MAX_MODEL_XML_BYTES, options.verifyAllEntries);
  const modelTag = model.match(/<model\b[^>]*>/iu)?.[0];
  if (!modelTag) throw new Error("Plasticity 3MF model has no model element");
  const unit = attribute(modelTag, "unit");
  const modelUnit = unit === void 0 ? "millimeter" : unit;
  if (!Object.hasOwn(UNIT_TO_MILLIMETERS, modelUnit) || options.requireMeter && modelUnit !== "meter") {
    throw new Error(options.requireMeter ? `Plasticity 3MF model unit must be meter after the verified 0.001 millimeter export scale; got ${unit ?? "missing"}` : `Reference 3MF model has an unsupported unit: ${unit ?? "missing"}`);
  }
  if (!/<mesh\b/iu.test(model) || !/<build\b/iu.test(model)) {
    throw new Error("Plasticity 3MF model must contain a mesh and build section");
  }
  const objectIds2 = /* @__PURE__ */ new Set();
  for (const match of model.matchAll(/<object\b[^>]*>/giu)) {
    const id = Number(attribute(match[0], "id"));
    if (!Number.isSafeInteger(id) || id < 0 || objectIds2.has(id)) throw new Error("Plasticity 3MF contains an invalid or duplicate object ID");
    objectIds2.add(id);
  }
  const buildMatches = [...model.matchAll(/<item\b[^>]*\/?\s*>/giu)];
  for (const match of buildMatches) {
    const objectId2 = Number(attribute(match[0], "objectid"));
    if (!Number.isSafeInteger(objectId2) || !objectIds2.has(objectId2)) throw new Error("Plasticity 3MF build item references an unknown object");
  }
  const coordinates = [];
  let triangles = 0;
  for (const mesh of model.matchAll(/<mesh\b[^>]*>([\s\S]*?)<\/mesh>/giu)) {
    const meshXml = mesh[1];
    const meshCoordinates = [];
    for (const match of meshXml.matchAll(/<vertex\b[^>]*\/?\s*>/giu)) {
      const x = Number(attribute(match[0], "x"));
      const y = Number(attribute(match[0], "y"));
      const z = Number(attribute(match[0], "z"));
      if (![x, y, z].every(Number.isFinite)) throw new Error("Plasticity 3MF contains a non-finite vertex coordinate");
      meshCoordinates.push([x, y, z]);
      coordinates.push([x, y, z]);
    }
    for (const match of meshXml.matchAll(/<triangle\b[^>]*\/?\s*>/giu)) {
      const indices = ["v1", "v2", "v3"].map((name) => Number(attribute(match[0], name)));
      if (indices.some((index) => !Number.isSafeInteger(index) || index < 0 || index >= meshCoordinates.length)) {
        throw new Error("Plasticity 3MF triangle references an unavailable mesh vertex");
      }
      if (new Set(indices).size !== 3) throw new Error("Plasticity 3MF contains a degenerate triangle index set");
      triangles += 1;
    }
  }
  const objects = objectIds2.size;
  const buildItems = buildMatches.length;
  if (coordinates.length === 0 || triangles === 0 || objects === 0 || buildItems === 0) {
    throw new Error("Plasticity 3MF contains no complete printable mesh build");
  }
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const point of coordinates) {
    for (let axis = 0; axis < 3; axis += 1) {
      const millimeters = point[axis] * UNIT_TO_MILLIMETERS[modelUnit];
      min[axis] = Math.min(min[axis], millimeters);
      max[axis] = Math.max(max[axis], millimeters);
    }
  }
  const size = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
  return { modelUnit, objects, buildItems, vertices: coordinates.length, triangles, boundsMm: { min, max, size } };
}
function readCentralDirectory(data, options) {
  const eocd = findEndOfCentralDirectory(data);
  const disk = data.readUInt16LE(eocd + 4);
  const centralDisk = data.readUInt16LE(eocd + 6);
  const diskEntries = data.readUInt16LE(eocd + 8);
  const totalEntries = data.readUInt16LE(eocd + 10);
  const centralSize = data.readUInt32LE(eocd + 12);
  const centralOffset = data.readUInt32LE(eocd + 16);
  if (disk !== 0 || centralDisk !== 0 || diskEntries !== totalEntries) throw new Error("Multipart 3MF ZIP archives are unsupported");
  if (totalEntries === 65535 || centralSize === 4294967295 || centralOffset === 4294967295) throw new Error("ZIP64 3MF archives are unsupported");
  ensureRange(data, centralOffset, centralSize, "central directory");
  if (centralOffset + centralSize !== eocd) throw new Error("Malformed 3MF central directory bounds");
  if (totalEntries === 0 || totalEntries > MAX_THREE_MF_ENTRIES) throw new Error(`3MF package must contain between 1 and ${MAX_THREE_MF_ENTRIES} entries`);
  const entries = /* @__PURE__ */ new Map();
  let offset = centralOffset;
  let totalExpandedBytes = 0;
  for (let index = 0; index < totalEntries; index += 1) {
    ensureRange(data, offset, 46, "central directory entry");
    if (data.readUInt32LE(offset) !== 33639248) throw new Error("Malformed 3MF central directory entry");
    const flags = data.readUInt16LE(offset + 8);
    const method = data.readUInt16LE(offset + 10);
    const crc322 = data.readUInt32LE(offset + 16);
    const compressedSize = data.readUInt32LE(offset + 20);
    const uncompressedSize = data.readUInt32LE(offset + 24);
    const nameLength = data.readUInt16LE(offset + 28);
    const extraLength = data.readUInt16LE(offset + 30);
    const commentLength = data.readUInt16LE(offset + 32);
    const startDisk = data.readUInt16LE(offset + 34);
    const externalAttributes = data.readUInt32LE(offset + 38);
    const localOffset = data.readUInt32LE(offset + 42);
    const entryLength = 46 + nameLength + extraLength + commentLength;
    ensureRange(data, offset, entryLength, "central directory entry");
    if (startDisk !== 0 || compressedSize === 4294967295 || uncompressedSize === 4294967295 || localOffset === 4294967295) throw new Error("Split-disk or ZIP64 3MF archives are unsupported");
    const rawName = data.subarray(offset + 46, offset + 46 + nameLength);
    if ((flags & 2048) === 0 && [...rawName].some((value) => value > 127)) throw new Error("Non-ASCII 3MF ZIP paths must declare UTF-8 encoding");
    const name = rawName.toString("utf8");
    if (name.includes("\uFFFD") || name.includes("\0") || /[\u0001-\u001f\u007f]/u.test(name)) throw new Error("Invalid 3MF ZIP path encoding");
    assertSafeEntryName(name);
    if ((flags & (1 | 64 | 8192)) !== 0) throw new Error(`Encrypted 3MF ZIP entry is unsupported: ${name}`);
    if (method !== 0 && method !== 8) throw new Error(`Unsupported 3MF ZIP compression method ${method}: ${name}`);
    const maximumEntryBytes = options.maxEntryBytes ?? MAX_MODEL_XML_BYTES;
    if (uncompressedSize > maximumEntryBytes) throw new Error(`3MF ZIP entry is excessively large: ${name}`);
    totalExpandedBytes += uncompressedSize;
    if (options.maxExpandedBytes !== void 0 && totalExpandedBytes > options.maxExpandedBytes) throw new Error("Reference 3MF package expands beyond its total size limit");
    if (uncompressedSize > MAX_MODEL_XML_BYTES && name === "3D/3dmodel.model") throw new Error("Plasticity 3MF model XML is excessively large");
    const hostSystem = data.readUInt16LE(offset + 4) >>> 8;
    const unixType = externalAttributes >>> 16 & 61440;
    if (hostSystem === 3 && unixType !== 0 && unixType !== 32768 && unixType !== 16384) throw new Error(`Non-regular 3MF ZIP entry is unsupported: ${name}`);
    if (entries.has(name)) throw new Error(`Duplicate 3MF ZIP entry: ${name}`);
    entries.set(name, { name, flags, method, crc32: crc322, compressedSize, uncompressedSize, localOffset, externalAttributes, centralDirectoryOffset: centralOffset });
    offset += entryLength;
  }
  if (offset !== centralOffset + centralSize) throw new Error("Malformed 3MF central directory size");
  return entries;
}
function extractUtf8Entry(data, entry, maximumBytes, verifyCrc = false) {
  if (entry.uncompressedSize > maximumBytes) throw new Error(`3MF ZIP entry is excessively large: ${entry.name}`);
  return readZipEntry(data, entry, maximumBytes, verifyCrc).toString("utf8");
}
function extractXmlEntry(data, entry, maximumBytes, verifyCrc = false) {
  const xml = extractUtf8Entry(data, entry, maximumBytes, verifyCrc);
  if (/<!DOCTYPE|<!ENTITY/iu.test(xml)) throw new Error(`3MF XML part contains unsupported declarations: ${entry.name}`);
  return xml;
}
function readZipEntry(data, entry, maximumBytes, verifyCrc = true) {
  if (entry.uncompressedSize > maximumBytes) throw new Error(`3MF ZIP entry is excessively large: ${entry.name}`);
  ensureRange(data, entry.localOffset, 30, `local ZIP header for ${entry.name}`);
  if (data.readUInt32LE(entry.localOffset) !== 67324752) throw new Error(`Malformed local ZIP header for ${entry.name}`);
  const method = data.readUInt16LE(entry.localOffset + 8);
  const flags = data.readUInt16LE(entry.localOffset + 6);
  const localCrc = data.readUInt32LE(entry.localOffset + 14);
  const localCompressedSize = data.readUInt32LE(entry.localOffset + 18);
  const localUncompressedSize = data.readUInt32LE(entry.localOffset + 22);
  const nameLength = data.readUInt16LE(entry.localOffset + 26);
  const extraLength = data.readUInt16LE(entry.localOffset + 28);
  const payloadOffset = entry.localOffset + 30 + nameLength + extraLength;
  ensureRange(data, payloadOffset, entry.compressedSize, `ZIP payload for ${entry.name}`);
  if (payloadOffset + entry.compressedSize > entry.centralDirectoryOffset) throw new Error(`3MF ZIP payload overlaps its central directory: ${entry.name}`);
  const localName = data.subarray(entry.localOffset + 30, entry.localOffset + 30 + nameLength).toString("utf8");
  if (localName !== entry.name || method !== entry.method || flags !== entry.flags) throw new Error(`Inconsistent ZIP headers for ${entry.name}`);
  if ((flags & 8) === 0 && (localCrc !== entry.crc32 || localCompressedSize !== entry.compressedSize || localUncompressedSize !== entry.uncompressedSize)) {
    throw new Error(`Inconsistent ZIP sizes or checksum for ${entry.name}`);
  }
  const compressed = data.subarray(payloadOffset, payloadOffset + entry.compressedSize);
  let contents;
  try {
    contents = method === 0 ? Buffer.from(compressed) : (0, import_node_zlib.inflateRawSync)(compressed, { maxOutputLength: Math.max(1, Math.min(maximumBytes, entry.uncompressedSize)) });
  } catch (error) {
    throw new Error(`Cannot decompress 3MF ZIP entry ${entry.name}: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (contents.length !== entry.uncompressedSize) throw new Error(`Truncated 3MF ZIP entry: ${entry.name}`);
  if (verifyCrc && crc32(contents) !== entry.crc32) throw new Error(`3MF ZIP entry CRC-32 mismatch: ${entry.name}`);
  return contents;
}
function findEndOfCentralDirectory(data) {
  const minimum = Math.max(0, data.length - 65557);
  for (let offset = data.length - 22; offset >= minimum; offset -= 1) {
    if (data.readUInt32LE(offset) === 101010256) {
      const commentLength = data.readUInt16LE(offset + 20);
      if (offset + 22 + commentLength === data.length) return offset;
    }
  }
  throw new Error("Plasticity produced an invalid 3MF ZIP archive");
}
function assertSafeEntryName(name) {
  if (!name || name.includes("\\") || name.startsWith("/") || name.split("/").some((part) => part === "..")) {
    throw new Error(`Plasticity 3MF contains an unsafe ZIP entry path: ${name}`);
  }
}
function ensureRange(data, offset, length, label) {
  if (!Number.isSafeInteger(offset) || !Number.isSafeInteger(length) || offset < 0 || length < 0 || offset + length > data.length) {
    throw new Error(`Malformed 3MF ${label}`);
  }
}
function attribute(tag, name) {
  const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*(["'])(.*?)\\1`, "iu"));
  return match?.[2];
}
var CRC32_TABLE = new Uint32Array(256).map((_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) value = value >>> 1 ^ (value & 1 ? 3988292384 : 0);
  return value >>> 0;
});
function crc32(data) {
  let crc = 4294967295;
  for (const value of data) crc = CRC32_TABLE[(crc ^ value) & 255] ^ crc >>> 8;
  return (crc ^ 4294967295) >>> 0;
}

// work/adapter/src/plasticity/obj.ts
var MAX_OBJ_BYTES = 1024 * 1024 * 1024;
function validateObj(data) {
  if (data.length === 0 || data.length > MAX_OBJ_BYTES) throw new Error("Plasticity produced an empty or excessively large OBJ file");
  const text = data.toString("utf8");
  if (text.includes("\0") || text.includes("\uFFFD")) throw new Error("Plasticity produced an invalid UTF-8 OBJ file");
  let declaredObjects = 0;
  let textureCoordinates = 0;
  let normals = 0;
  let faces = 0;
  let triangles = 0;
  const vertices = [];
  for (const rawLine of text.split(/\r?\n/u)) {
    const line = rawLine.trim();
    if (line.length === 0 || line.startsWith("#")) continue;
    const fields = line.split(/\s+/u);
    const keyword = fields[0];
    if (keyword === "o") {
      declaredObjects += 1;
      continue;
    }
    if (keyword === "v") {
      if (fields.length < 4 || fields.length > 5) throw new Error("Plasticity produced a malformed OBJ vertex");
      vertices.push([
        finiteNumber(fields[1], "OBJ vertex X"),
        finiteNumber(fields[2], "OBJ vertex Y"),
        finiteNumber(fields[3], "OBJ vertex Z")
      ]);
      continue;
    }
    if (keyword === "vt") {
      if (fields.length < 2 || fields.length > 4) throw new Error("Plasticity produced a malformed OBJ texture coordinate");
      fields.slice(1).forEach((field) => finiteNumber(field, "OBJ texture coordinate"));
      textureCoordinates += 1;
      continue;
    }
    if (keyword === "vn") {
      if (fields.length !== 4) throw new Error("Plasticity produced a malformed OBJ normal");
      fields.slice(1).forEach((field) => finiteNumber(field, "OBJ normal"));
      normals += 1;
      continue;
    }
    if (keyword === "f") {
      if (fields.length < 4) throw new Error("Plasticity produced an OBJ face with fewer than three vertices");
      for (const reference of fields.slice(1)) validateFaceReference(reference, vertices.length, textureCoordinates, normals);
      faces += 1;
      triangles += fields.length - 3;
    }
  }
  if (vertices.length === 0 || faces === 0) throw new Error("Plasticity produced an OBJ file without mesh vertices and faces");
  const min = [...vertices[0]];
  const max = [...vertices[0]];
  for (const vertex of vertices.slice(1)) {
    for (let axis = 0; axis < 3; axis += 1) {
      min[axis] = Math.min(min[axis], vertex[axis]);
      max[axis] = Math.max(max[axis], vertex[axis]);
    }
  }
  return {
    objects: Math.max(1, declaredObjects),
    vertices: vertices.length,
    textureCoordinates,
    normals,
    faces,
    triangles,
    boundsMm: { min, max, size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]] }
  };
}
function finiteNumber(value, label) {
  const parsed = Number(value);
  if (value === void 0 || value.trim().length === 0 || !Number.isFinite(parsed)) throw new Error(`${label} must be finite`);
  return parsed;
}
function validateFaceReference(reference, vertexCount, textureCount, normalCount) {
  const parts = reference.split("/");
  if (parts.length > 3 || parts[0]?.length === 0) throw new Error("Plasticity produced a malformed OBJ face reference");
  validateIndex(parts[0], vertexCount, "vertex");
  if (parts.length >= 2 && parts[1]?.length) validateIndex(parts[1], textureCount, "texture coordinate");
  if (parts.length === 3 && parts[2]?.length) validateIndex(parts[2], normalCount, "normal");
}
function validateIndex(value, count, label) {
  const index = Number(value);
  if (!Number.isInteger(index) || index === 0) throw new Error(`OBJ ${label} index must be a nonzero integer`);
  const resolved = index > 0 ? index - 1 : count + index;
  if (resolved < 0 || resolved >= count) throw new Error(`OBJ ${label} index is out of range`);
}

// work/adapter/src/plasticity/hiddenline-svg.ts
var MAX_HIDDEN_LINE_POINTS = 2e6;
var MAX_HIDDEN_LINE_SEGMENTS = 1e5;
var MAX_HIDDEN_LINE_SVG_BYTES = 16 * 1024 * 1024;
function serializeHiddenLineSvg(input) {
  const { positions, segments, scaleXmmPerPixel, scaleYmmPerPixel } = input;
  const marginMm = input.marginMm ?? 1;
  requirePositiveFinite2(scaleXmmPerPixel, "Horizontal projection scale");
  requirePositiveFinite2(scaleYmmPerPixel, "Vertical projection scale");
  if (!Number.isFinite(marginMm) || marginMm < 0 || marginMm > 1e3) {
    throw new Error("SVG margin must be a finite value between 0 and 1000 mm");
  }
  if (!Array.isArray(positions) || positions.length < 4 || positions.length % 2 !== 0 || positions.length / 2 > MAX_HIDDEN_LINE_POINTS) {
    throw new Error(`Hidden-line projection must contain 2 to ${MAX_HIDDEN_LINE_POINTS.toLocaleString("en-US")} points`);
  }
  if (!Array.isArray(segments) || segments.length === 0 || segments.length > MAX_HIDDEN_LINE_SEGMENTS) {
    throw new Error(`Hidden-line projection must contain 1 to ${MAX_HIDDEN_LINE_SEGMENTS.toLocaleString("en-US")} segments`);
  }
  for (let index = 0; index < positions.length; index += 1) {
    if (!Number.isFinite(positions[index])) throw new Error(`Hidden-line projection contains a non-finite coordinate at index ${index}`);
  }
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  const projectedSegments = segments.map((segment, index) => {
    if (!Number.isInteger(segment.bodyIndex) || segment.bodyIndex < 0) throw new Error(`Hidden-line segment ${index} has an invalid body index`);
    if (typeof segment.category !== "string" || segment.category.length === 0 || segment.category.length > 256) {
      throw new Error(`Hidden-line segment ${index} has an invalid category`);
    }
    if (!Number.isInteger(segment.offset) || !Number.isInteger(segment.count) || segment.offset < 0 || segment.count < 2 || segment.count > MAX_HIDDEN_LINE_POINTS) {
      throw new Error(`Hidden-line segment ${index} has an invalid point range`);
    }
    const end = segment.offset + segment.count * 2;
    if (end > positions.length) throw new Error(`Hidden-line segment ${index} point range exceeds the projection data`);
    const points = [];
    for (let pointIndex = 0; pointIndex < segment.count; pointIndex += 1) {
      const positionIndex = segment.offset + pointIndex * 2;
      const x = positions[positionIndex] * scaleXmmPerPixel;
      const y = -positions[positionIndex + 1] * scaleYmmPerPixel;
      if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`Hidden-line segment ${index} exceeds finite SVG coordinates`);
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
      points.push([x, y]);
    }
    return { segment, points };
  });
  const widthMm = maxX - minX;
  const heightMm = maxY - minY;
  if (!Number.isFinite(widthMm) || !Number.isFinite(heightMm) || widthMm <= 1e-9 || heightMm <= 1e-9) {
    throw new Error("Hidden-line projection has no measurable width or height in the selected orthographic view");
  }
  const pageWidthMm = widthMm + marginMm * 2;
  const pageHeightMm = heightMm + marginMm * 2;
  const paths = projectedSegments.map(({ segment, points }) => {
    const pathData = points.map(([x, y], index) => `${index === 0 ? "M" : "L"} ${formatNumber(x - minX + marginMm)} ${formatNumber(y - minY + marginMm)}`).join(" ");
    const hidden = segment.category.includes("Hidden");
    const silhouette = segment.category.includes("Silhouette");
    const smooth = segment.category.includes("Smooth");
    const strokeWidthMm = hidden || smooth ? 0.25 : 0.5;
    const dash = hidden ? ' stroke-dasharray="3 1.5"' : "";
    const color = hidden ? "#737b86" : "#20252b";
    return `<path d="${pathData}" fill="none" stroke="${color}" stroke-width="${formatNumber(strokeWidthMm)}" stroke-linecap="round" stroke-linejoin="round"${silhouette ? ' data-silhouette="true"' : ""}${dash} data-body-index="${segment.bodyIndex}" data-category="${escapeXml(segment.category)}"/>`;
  }).join("");
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${formatNumber(pageWidthMm)}mm" height="${formatNumber(pageHeightMm)}mm" viewBox="0 0 ${formatNumber(pageWidthMm)} ${formatNumber(pageHeightMm)}" data-source="plasticity-native-hidden-line" data-units="mm">
  <title>Plasticity native hidden-line projection</title>
  <desc>Orthographic projection of native Plasticity geometry. Dimensions are projected model millimeters.</desc>
  <g fill="none">${paths}</g>
</svg>
`;
  if (Buffer.byteLength(svg, "utf8") > MAX_HIDDEN_LINE_SVG_BYTES) throw new Error("SVG export exceeds the 16 MiB output limit");
  return svg;
}
function requirePositiveFinite2(value, label) {
  if (!Number.isFinite(value) || value <= 0) throw new Error(`${label} must be positive finite`);
}
function formatNumber(value) {
  const stable = Math.abs(value) < 1e-12 ? 0 : value;
  return Number(stable.toPrecision(12)).toString();
}
function escapeXml(value) {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll("'", "&apos;");
}

// work/adapter/src/plasticity/svg-tessellation.ts
function tessellateCurve(evaluate2, chordToleranceMm, angleToleranceDegrees) {
  const MAX_CURVE_TESSELLATION_POINTS = 16384;
  const MAX_CURVE_TESSELLATION_DEPTH = 18;
  const INITIAL_CURVE_TESSELLATION_SEGMENTS = 16;
  if (!Number.isFinite(chordToleranceMm) || chordToleranceMm <= 0 || chordToleranceMm > 5) {
    throw new Error("SVG curve chord tolerance must be a positive finite value within (0, 5] mm");
  }
  if (!Number.isFinite(angleToleranceDegrees) || angleToleranceDegrees <= 0 || angleToleranceDegrees > 30) {
    throw new Error("SVG curve angle tolerance must be a positive finite value within (0, 30] degrees");
  }
  const evaluations = /* @__PURE__ */ new Map();
  const sample = (parameter) => {
    const cached = evaluations.get(parameter);
    if (cached) return cached;
    const value = evaluate2(parameter);
    if (!value || !Array.isArray(value.point) || value.point.length !== 3 || !Array.isArray(value.tangent) || value.tangent.length !== 3) {
      throw new Error("SVG curve evaluator returned an invalid point or tangent");
    }
    if (![...value.point, ...value.tangent].every(Number.isFinite)) {
      throw new Error("SVG curve evaluator returned a non-finite point or tangent");
    }
    const tangentLength = Math.hypot(...value.tangent);
    if (!(tangentLength > 1e-12)) throw new Error("SVG curve evaluator returned a zero tangent");
    const normalized = {
      point: [...value.point],
      tangent: value.tangent.map((component) => component / tangentLength)
    };
    evaluations.set(parameter, normalized);
    return normalized;
  };
  const first = sample(0);
  const last = sample(1);
  const points = [first.point];
  let maxChordDeviationMm = 0;
  const angleLimitRadians = angleToleranceDegrees * Math.PI / 180;
  const distanceFromChord = (point, start, end) => {
    const direction = end.map((component, axis) => component - start[axis]);
    const relative = point.map((component, axis) => component - start[axis]);
    const squaredLength = direction.reduce((sum, component) => sum + component * component, 0);
    const parameter = squaredLength > 1e-24 ? Math.max(0, Math.min(1, relative.reduce((sum, component, axis) => sum + component * direction[axis], 0) / squaredLength)) : 0;
    return Math.hypot(...relative.map((component, axis) => component - direction[axis] * parameter));
  };
  const tangentAngle = (left, right) => {
    const cosine = Math.max(-1, Math.min(1, left.reduce((sum, component, axis) => sum + component * right[axis], 0)));
    return Math.acos(cosine);
  };
  const subdivide = (startParameter, start, endParameter, end, depth) => {
    const span = endParameter - startParameter;
    const probes = [sample(startParameter + span * 0.25), sample(startParameter + span * 0.5), sample(startParameter + span * 0.75)];
    const deviation = Math.max(...probes.map((probe) => distanceFromChord(probe.point, start.point, end.point)));
    const tangentSamples = [start, ...probes, end];
    let maximumAngle = 0;
    for (let index = 0; index + 1 < tangentSamples.length; index += 1) {
      maximumAngle = Math.max(maximumAngle, tangentAngle(tangentSamples[index].tangent, tangentSamples[index + 1].tangent));
    }
    if (deviation <= chordToleranceMm && maximumAngle <= angleLimitRadians) {
      maxChordDeviationMm = Math.max(maxChordDeviationMm, deviation);
      if (points.length >= MAX_CURVE_TESSELLATION_POINTS) throw new Error("SVG curve tessellation exceeds the point limit");
      points.push(end.point);
      return;
    }
    if (depth >= MAX_CURVE_TESSELLATION_DEPTH) throw new Error("SVG curve could not meet the requested chord and angular tolerances");
    if (points.length + evaluations.size >= MAX_CURVE_TESSELLATION_POINTS * 3) throw new Error("SVG curve tessellation exceeds the evaluation limit");
    const middleParameter = startParameter + span * 0.5;
    const middle = sample(middleParameter);
    subdivide(startParameter, start, middleParameter, middle, depth + 1);
    subdivide(middleParameter, middle, endParameter, end, depth + 1);
  };
  let previousParameter = 0;
  let previous = first;
  for (let index = 1; index <= INITIAL_CURVE_TESSELLATION_SEGMENTS; index += 1) {
    const parameter = index / INITIAL_CURVE_TESSELLATION_SEGMENTS;
    const current = parameter === 1 ? last : sample(parameter);
    subdivide(previousParameter, previous, parameter, current, 0);
    previousParameter = parameter;
    previous = current;
  }
  return { points, maxChordDeviationMm, samples: evaluations.size };
}

// work/adapter/src/plasticity/svg-ellipse.ts
function fitSvgConicEllipse(samples) {
  if (samples.length !== 5 || samples.some((point) => point.length !== 2 || !point.every(Number.isFinite))) {
    throw new Error("Rational conic requires five finite planar samples");
  }
  const origin = [
    samples.reduce((sum, point) => sum + point[0], 0) / samples.length,
    samples.reduce((sum, point) => sum + point[1], 0) / samples.length
  ];
  const scale8 = Math.max(...samples.map((point) => Math.hypot(point[0] - origin[0], point[1] - origin[1])));
  if (!(scale8 > 1e-12) || !Number.isFinite(scale8)) throw new Error("Rational conic samples do not define a stable ellipse");
  const rows = samples.map(([xWorld, yWorld]) => {
    const x = (xWorld - origin[0]) / scale8;
    const y = (yWorld - origin[1]) / scale8;
    return [x * x, x * y, y * y, x, y, 1];
  });
  const coefficients = rows[0].map((_, column) => {
    const minor = rows.map((row) => row.filter((__, index) => index !== column));
    return (column % 2 === 0 ? 1 : -1) * determinant(minor);
  });
  const coefficientScale = Math.max(...coefficients.map(Math.abs));
  if (!(coefficientScale > 1e-14) || !Number.isFinite(coefficientScale)) {
    throw new Error("Rational conic samples do not define a stable ellipse");
  }
  let [a, b, c, d, e, f] = coefficients.map((value) => value / coefficientScale);
  if (a + c < 0) [a, b, c, d, e, f] = [-a, -b, -c, -d, -e, -f];
  const trace = a + c;
  const discriminant = Math.hypot(a - c, b);
  const lambdaMin = (trace - discriminant) / 2;
  const lambdaMax = (trace + discriminant) / 2;
  const quadraticDeterminant = a * c - b * b / 4;
  if (!(lambdaMin > 1e-12) || !(lambdaMax > 0) || !(quadraticDeterminant > 1e-14)) {
    throw new Error("Rational conic samples do not define a stable ellipse");
  }
  const centerNormalized = [
    (b * e - 2 * c * d) / (4 * quadraticDeterminant),
    (b * d - 2 * a * e) / (4 * quadraticDeterminant)
  ];
  const [cx, cy] = centerNormalized;
  const level = -(a * cx * cx + b * cx * cy + c * cy * cy + d * cx + e * cy + f);
  if (!(level > 1e-14) || !Number.isFinite(level)) {
    throw new Error("Rational conic samples do not define a stable ellipse");
  }
  const majorRadius = scale8 * Math.sqrt(level / lambdaMin);
  const minorRadius = scale8 * Math.sqrt(level / lambdaMax);
  if (!Number.isFinite(majorRadius) || !Number.isFinite(minorRadius) || !(minorRadius > 1e-12)) {
    throw new Error("Rational conic samples do not define positive ellipse radii");
  }
  let axisX;
  let axisY;
  if (Math.abs(b) > 1e-14) {
    axisX = b;
    axisY = 2 * (lambdaMin - a);
  } else if (a <= c) {
    axisX = 1;
    axisY = 0;
  } else {
    axisX = 0;
    axisY = 1;
  }
  const axisLength = Math.hypot(axisX, axisY);
  axisX /= axisLength;
  axisY /= axisLength;
  if (axisX < -1e-12 || Math.abs(axisX) <= 1e-12 && axisY < 0) {
    axisX = -axisX;
    axisY = -axisY;
  }
  const majorAxis = [axisX, axisY];
  const minorAxis = [-axisY, axisX];
  const ellipse = {
    center: [origin[0] + scale8 * cx, origin[1] + scale8 * cy],
    majorRadius,
    minorRadius,
    majorAxis,
    minorAxis,
    rotationDegrees: Math.atan2(axisY, axisX) * 180 / Math.PI
  };
  for (const point of samples) {
    if (Math.abs(normalizedEllipseRadius(ellipse.center, majorRadius, minorRadius, majorAxis, minorAxis, point) - 1) > 1e-7) {
      throw new Error("Rational conic samples do not agree with one stable ellipse");
    }
  }
  return ellipse;
}
function fitSvgEllipse(samples) {
  if (samples.length !== 5 || samples.some((point) => point.length !== 2 || !point.every(Number.isFinite))) {
    throw new Error("Native Ellipse requires five finite full-carrier samples");
  }
  const center = [
    (samples[0][0] + samples[2][0]) / 2,
    (samples[0][1] + samples[2][1]) / 2
  ];
  const oppositeCenter = [
    (samples[1][0] + samples[3][0]) / 2,
    (samples[1][1] + samples[3][1]) / 2
  ];
  const scale8 = Math.max(1, ...samples.map((point) => Math.hypot(point[0] - center[0], point[1] - center[1])));
  const tolerance = scale8 * 1e-8;
  const near2 = (left, right) => Math.hypot(left[0] - right[0], left[1] - right[1]) <= tolerance;
  if (!near2(samples[0], samples[4]) || !near2(center, oppositeCenter) || !near2([2 * center[0] - samples[0][0], 2 * center[1] - samples[0][1]], samples[2]) || !near2([2 * center[0] - samples[1][0], 2 * center[1] - samples[1][1]], samples[3])) {
    throw new Error("Native Ellipse carrier samples do not form two diametric pairs");
  }
  const first = [samples[0][0] - center[0], samples[0][1] - center[1]];
  const quarter = [samples[1][0] - center[0], samples[1][1] - center[1]];
  const xx = first[0] * first[0] + quarter[0] * quarter[0];
  const xy = first[0] * first[1] + quarter[0] * quarter[1];
  const yy = first[1] * first[1] + quarter[1] * quarter[1];
  const halfTrace = (xx + yy) / 2;
  const halfDifference = Math.hypot((xx - yy) / 2, xy);
  const majorRadius = Math.sqrt(halfTrace + halfDifference);
  const minorRadius = Math.sqrt(halfTrace - halfDifference);
  if (!Number.isFinite(majorRadius) || !Number.isFinite(minorRadius) || !(minorRadius > 0)) {
    throw new Error("Native Ellipse carrier samples do not define positive finite radii");
  }
  const rotation = halfDifference <= majorRadius * majorRadius * 1e-12 ? 0 : Math.atan2(2 * xy, xx - yy) / 2;
  let majorX = Math.cos(rotation);
  let majorY = Math.sin(rotation);
  if (majorX < -1e-12 || Math.abs(majorX) <= 1e-12 && majorY < 0) {
    majorX = -majorX;
    majorY = -majorY;
  }
  const majorAxis = [majorX, majorY];
  const minorAxis = [-majorY, majorX];
  for (const point of samples.slice(0, 4)) {
    if (Math.abs(normalizedEllipseRadius(center, majorRadius, minorRadius, majorAxis, minorAxis, point) - 1) > 1e-8) {
      throw new Error("Native Ellipse carrier samples do not agree with one analytic ellipse");
    }
  }
  return {
    center,
    majorRadius,
    minorRadius,
    majorAxis,
    minorAxis,
    rotationDegrees: Math.atan2(majorY, majorX) * 180 / Math.PI
  };
}
function analyzeSvgEllipseArc(ellipse, start, end, startTangent, parameterStart, parameterEnd, parameterPeriod) {
  if (![...start, ...end, ...startTangent, parameterStart, parameterEnd, parameterPeriod].every(Number.isFinite)) {
    throw new Error("Native Ellipse arc parameters and vectors must be finite");
  }
  const thetaAt = (point) => {
    const dx = point[0] - ellipse.center[0];
    const dy = point[1] - ellipse.center[1];
    return Math.atan2(
      (dx * ellipse.minorAxis[0] + dy * ellipse.minorAxis[1]) / ellipse.minorRadius,
      (dx * ellipse.majorAxis[0] + dy * ellipse.majorAxis[1]) / ellipse.majorRadius
    );
  };
  const thetaStart = thetaAt(start);
  const thetaEnd = thetaAt(end);
  const endpointRadiusError = Math.max(
    Math.abs(normalizedEllipseRadius(ellipse.center, ellipse.majorRadius, ellipse.minorRadius, ellipse.majorAxis, ellipse.minorAxis, start) - 1),
    Math.abs(normalizedEllipseRadius(ellipse.center, ellipse.majorRadius, ellipse.minorRadius, ellipse.majorAxis, ellipse.minorAxis, end) - 1)
  );
  if (endpointRadiusError > 1e-8) throw new Error("Native Ellipse arc endpoints do not lie on the fitted analytic ellipse");
  if (!(parameterPeriod > 0)) throw new Error("Native Ellipse carrier parameter interval must be positive");
  const sweepRadians = Math.abs(parameterEnd - parameterStart) / parameterPeriod * 2 * Math.PI;
  if (!(sweepRadians > 1e-10 && sweepRadians < 2 * Math.PI - 1e-10)) {
    throw new Error("Native Ellipse arc sweep must be strictly between zero and one full turn");
  }
  const positiveTangent = [
    -ellipse.majorRadius * Math.sin(thetaStart) * ellipse.majorAxis[0] + ellipse.minorRadius * Math.cos(thetaStart) * ellipse.minorAxis[0],
    -ellipse.majorRadius * Math.sin(thetaStart) * ellipse.majorAxis[1] + ellipse.minorRadius * Math.cos(thetaStart) * ellipse.minorAxis[1]
  ];
  const tangentLength = Math.hypot(...startTangent);
  const positiveTangentLength = Math.hypot(...positiveTangent);
  if (!(tangentLength > 0) || !(positiveTangentLength > 0)) throw new Error("Native Ellipse arc tangent must be nonzero");
  const alignment = (startTangent[0] * positiveTangent[0] + startTangent[1] * positiveTangent[1]) / (tangentLength * positiveTangentLength);
  if (Math.abs(Math.abs(alignment) - 1) > 1e-7) throw new Error("Native Ellipse start tangent does not follow the fitted analytic ellipse");
  const sweepFlag = alignment > 0 ? 1 : 0;
  const expectedEnd = thetaStart + (sweepFlag === 1 ? sweepRadians : -sweepRadians);
  const endpointAngleError = Math.atan2(Math.sin(thetaEnd - expectedEnd), Math.cos(thetaEnd - expectedEnd));
  if (Math.abs(endpointAngleError) > 1e-6) throw new Error("Native Ellipse arc interval, endpoints, and tangent disagree");
  const pointAt = (theta) => [
    ellipse.center[0] + ellipse.majorRadius * Math.cos(theta) * ellipse.majorAxis[0] + ellipse.minorRadius * Math.sin(theta) * ellipse.minorAxis[0],
    ellipse.center[1] + ellipse.majorRadius * Math.cos(theta) * ellipse.majorAxis[1] + ellipse.minorRadius * Math.sin(theta) * ellipse.minorAxis[1]
  ];
  const positiveAngle2 = (angle) => (angle % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
  const inSweep = (angle) => {
    const distance4 = sweepFlag === 1 ? positiveAngle2(angle - thetaStart) : positiveAngle2(thetaStart - angle);
    return distance4 <= sweepRadians + 1e-10;
  };
  const xExtremum = Math.atan2(ellipse.minorRadius * ellipse.minorAxis[0], ellipse.majorRadius * ellipse.majorAxis[0]);
  const yExtremum = Math.atan2(ellipse.minorRadius * ellipse.minorAxis[1], ellipse.majorRadius * ellipse.majorAxis[1]);
  const boundsPoints = [start, end];
  for (const angle of [xExtremum, xExtremum + Math.PI, yExtremum, yExtremum + Math.PI]) {
    if (inSweep(angle)) boundsPoints.push(pointAt(angle));
  }
  return { sweepRadians, largeArcFlag: sweepRadians > Math.PI + 1e-10 ? 1 : 0, sweepFlag, boundsPoints };
}
function normalizedEllipseRadius(center, majorRadius, minorRadius, majorAxis, minorAxis, point) {
  const dx = point[0] - center[0];
  const dy = point[1] - center[1];
  return Math.hypot(
    (dx * majorAxis[0] + dy * majorAxis[1]) / majorRadius,
    (dx * minorAxis[0] + dy * minorAxis[1]) / minorRadius
  );
}
function determinant(matrix) {
  const size = matrix.length;
  const values = matrix.map((row) => row.slice());
  let result = 1;
  for (let column = 0; column < size; column++) {
    let pivot = column;
    for (let row = column + 1; row < size; row++) {
      if (Math.abs(values[row][column]) > Math.abs(values[pivot][column])) pivot = row;
    }
    const pivotValue = values[pivot][column];
    if (Math.abs(pivotValue) <= 1e-14) return 0;
    if (pivot !== column) {
      [values[pivot], values[column]] = [values[column], values[pivot]];
      result = -result;
    }
    result *= values[column][column];
    for (let row = column + 1; row < size; row++) {
      const factor = values[row][column] / values[column][column];
      for (let next = column + 1; next < size; next++) values[row][next] = values[row][next] - factor * values[column][next];
    }
  }
  return result;
}

// work/adapter/src/plasticity/svg-cubic.ts
function isExactSvgCubicPolynomialDegree(degree, isRational) {
  return isRational === false && Number.isInteger(degree) && degree >= 1 && degree <= 3;
}
function fitSvgCubicBezier(samples) {
  if (samples.length !== 4 || samples.some((point) => point.length !== 2 || !point.every(Number.isFinite))) {
    throw new Error("Native cubic Bezier fit requires four finite 2D samples at 0, 1/3, 2/3 and 1");
  }
  const [start, firstInterior, secondInterior, end] = samples;
  const firstResidual = [
    27 * firstInterior[0] - 8 * start[0] - end[0],
    27 * firstInterior[1] - 8 * start[1] - end[1]
  ];
  const secondResidual = [
    27 * secondInterior[0] - start[0] - 8 * end[0],
    27 * secondInterior[1] - start[1] - 8 * end[1]
  ];
  const firstControl = [
    (2 * firstResidual[0] - secondResidual[0]) / 18,
    (2 * firstResidual[1] - secondResidual[1]) / 18
  ];
  const secondControl = [
    (2 * secondResidual[0] - firstResidual[0]) / 18,
    (2 * secondResidual[1] - firstResidual[1]) / 18
  ];
  return [start, firstControl, secondControl, end];
}
function evaluateSvgCubicBezier(controls, parameter) {
  if (!Number.isFinite(parameter) || parameter < 0 || parameter > 1) throw new Error("SVG cubic Bezier parameter must be within [0, 1]");
  const [p0, p1, p2, p3] = controls;
  const inverse = 1 - parameter;
  const w0 = inverse * inverse * inverse;
  const w1 = 3 * inverse * inverse * parameter;
  const w2 = 3 * inverse * parameter * parameter;
  const w3 = parameter * parameter * parameter;
  return [
    w0 * p0[0] + w1 * p1[0] + w2 * p2[0] + w3 * p3[0],
    w0 * p0[1] + w1 * p1[1] + w2 * p2[1] + w3 * p3[1]
  ];
}
function svgCubicBezierBoundsPoints(controls) {
  const points = [controls[0], controls[3]];
  const component = (index) => controls.map((point) => point[index]);
  for (const axis of [0, 1]) {
    const [p0, p1, p2, p3] = component(axis);
    const a = -p0 + 3 * p1 - 3 * p2 + p3;
    const b = 3 * p0 - 6 * p1 + 3 * p2;
    const c = -3 * p0 + 3 * p1;
    const qa = 3 * a;
    const qb = 2 * b;
    const qc = c;
    const scale8 = Math.max(1, Math.abs(qa), Math.abs(qb), Math.abs(qc));
    let roots;
    if (Math.abs(qa) <= scale8 * 1e-14) {
      roots = Math.abs(qb) <= scale8 * 1e-14 ? [] : [-qc / qb];
    } else {
      const discriminant = qb * qb - 4 * qa * qc;
      if (discriminant < -scale8 * scale8 * 1e-14) roots = [];
      else if (Math.abs(discriminant) <= scale8 * scale8 * 1e-14) roots = [-qb / (2 * qa)];
      else {
        const root = Math.sqrt(discriminant);
        const q = -0.5 * (qb + Math.sign(qb || 1) * root);
        roots = [q / qa, qc / q];
      }
    }
    for (const parameter of roots) {
      if (parameter > 0 && parameter < 1) points.push(evaluateSvgCubicBezier(controls, parameter));
    }
  }
  return points;
}

// work/adapter/src/plasticity/operations.ts
var findView = `const find = id => {
  for (const [versionId, item] of nativeApi.geo.geometryModel) {
    if (nativeApi.db.lookupStableId(versionId) === id) return item.view;
  }
  throw new Error('Unknown body ID: ' + id);
};`;
var findFaceViews = `${findView}
const selectedFaces = args.faces.map(reference => {
  const view = find(reference.bodyId);
  const index = view.high.faces.versionIds.indexOf(reference.faceId);
  if (index < 0) throw new Error('Stale or unknown face: ' + reference.bodyId + ':' + reference.faceId);
  return view.high.faces.get(index);
});`;
var findEdgeViews = `${findView}
const view = find(args.edges[0].bodyId);
const selectedEdges = args.edges.map(reference => {
  if (reference.bodyId !== args.edges[0].bodyId) throw new Error('Native edge edit requires one body');
  const index = view.high.edges.versionIds.indexOf(reference.edgeId);
  if (index < 0) throw new Error('Stale or unknown edge: ' + reference.bodyId + ':' + reference.edgeId);
  return view.high.edges.get(index);
});`;
var findCurveControlPoints = `const views = new Map();
for (const bodyId of new Set(args.points.map(point => point.bodyId))) {
  for (const [versionId, item] of nativeApi.geo.geometryModel) {
    if (nativeApi.db.lookupStableId(versionId) === bodyId && item.view?.constructor?.name === 'Wire') {
      views.set(bodyId, item.view);
      break;
    }
  }
  if (!views.has(bodyId)) throw new Error('Unknown current Wire ID: ' + bodyId);
}
const vertices = [];
const cvs = [];
for (const point of args.points) {
  const view = views.get(point.bodyId);
  const collection = point.kind === 'vertex' ? view.vertices : view.cvs;
  const found = Array.from(collection ?? []).find(candidate => Number(candidate.id) === point.pointId);
  if (!found) throw new Error('Unknown current curve control point: ' + point.bodyId + ':' + point.kind + ':' + point.pointId);
  (point.kind === 'vertex' ? vertices : cvs).push(found);
}`;
var findWritableInstanceEmpty = `const find = id => {
  const store = nativeApi.db.empties.write;
  const original = store.id2empty.get(id);
  if (original?.constructor?.name !== 'InstanceEmpty') throw new Error('Unknown native instance ID: ' + id);
  const copy = original.clone(false);
  copy.versionId = original.versionId;
  copy.targetKey = original.targetKey;
  copy.kind = original.kind;
  store.id2empty.set(id, copy);
  return copy;
};`;
var commandStart = (commandName, factoryName = "Factory") => `
  if (this.executor.isBusy) throw new Error('Plasticity is busy');
  const editor = this;
  let failure;
  const command = new this.commands.${commandName}(this);
  command.remember = false;
  command.execute = async function () {
    try {
      const factory = new ${factoryName}(editor).resource(this);`;
var commandEnd = `
      return await factory.commit();
    } catch (error) {
      failure = error;
      throw error;
    }
  };
  await this.exec(command);
  if (failure) throw failure;`;
var commandEndPreservingMeasurementNames = `
      const measurementNames = new Map(Array.from(editor.measurements.snapshot().repo?.measurements ?? [])
        .filter(measurement => typeof measurement.userData?.name === 'string')
        .map(measurement => [editor.measurements.lookupStableId(measurement.versionId), measurement.userData.name]));
      const result = await factory.commit();
      for (const measurement of editor.measurements.snapshot().repo?.measurements ?? []) {
        const name = measurementNames.get(editor.measurements.lookupStableId(measurement.versionId));
        if (name !== undefined && typeof measurement.userData?.name !== 'string') {
          measurement.userData ??= {};
          measurement.userData.name = name;
        }
      }
      return result;
    } catch (error) {
      failure = error;
      throw error;
    }
  };
  await this.exec(command);
  if (failure) throw failure;`;
var PlasticityOperations = class {
  runtime;
  datumRegistry;
  constructionGeometry;
  measurementOverlaySignature;
  constructor(runtime, sessionId = (0, import_node_crypto7.randomUUID)()) {
    this.runtime = runtime;
    this.datumRegistry = new DatumRegistry(sessionId);
    this.constructionGeometry = new ConstructionGeometry(runtime);
  }
  async state(timeoutMs = NATIVE_STATE_READ_TIMEOUT_MS) {
    const state = await this.runtime.getState(timeoutMs);
    const measurements = (state.measurements ?? []).filter(
      (measurement) => measurement.type === "DistanceMeasurement" && measurement.first?.positionMm && measurement.second?.positionMm && measurement.direction && measurement.normal && measurement.offsetMm.length >= 2 && typeof measurement.distanceMm === "number" && Number.isFinite(measurement.distanceMm)
    );
    const signature = JSON.stringify({
      documentToken: state.documentToken,
      measurements: measurements.map((measurement) => [
        measurement.versionId,
        measurement.first.positionMm,
        measurement.second.positionMm,
        measurement.direction,
        measurement.normal,
        measurement.offsetMm.slice(0, 2),
        measurement.distanceMm
      ])
    });
    if (this.measurementOverlaySignature !== signature && (measurements.length > 0 || this.measurementOverlaySignature !== void 0) && this.runtime.isUncertain?.() !== true && typeof this.runtime.mutate === "function") {
      await this.runtime.mutate(`function (LineSegmentHelper, Vector3, Vector2, makeAxisAlignedMeasurementPath, args) {
        const nativeLabels = this.measurements.distanceLabels;
        for (const label of nativeLabels.labels.slice()) {
          nativeLabels.group.remove(label);
          label.element?.remove();
        }
        nativeLabels.labels.length = 0;
        nativeLabels.segments.clear();
        this.measurements.distanceSegments.clear();
        const managerKey = '__plasticityMcpDistanceOverlays';
        if (!(this[managerKey] instanceof Map)) Object.defineProperty(this, managerKey, { value: new Map(), configurable: true });
        const manager = this[managerKey];
        const managedLabels = new Set(Array.from(manager.values()).flatMap(tag => tag.labels ?? []));
        for (const label of document.querySelectorAll('[data-plasticity-mcp-distance]')) {
          if (!managedLabels.has(label)) label.remove();
        }
        const tagged = this.helpers.scene.children.filter(helper => helper.userData?.plasticityMcpMeasurementOverlay);
        const viewports = Array.from(this.viewports);
        const currentVersions = new Set(args.measurements.map(measurement => measurement.versionId));
        const overlayKey = (documentToken, versionId) => documentToken + ':' + versionId;
        const removeOverlay = (key, tag) => {
          if (tag.frameId !== undefined) cancelAnimationFrame(tag.frameId);
          for (const label of tag.labels ?? []) label.remove();
          for (const helper of tag.helpers ?? (tag.helper ? [tag.helper] : [])) {
            if (helper.parent) this.helpers.remove(helper);
          }
          manager.delete(key);
        };
        for (const helper of tagged) {
          const tag = helper.userData.plasticityMcpMeasurementOverlay;
          const key = overlayKey(tag.documentToken, tag.versionId);
          tag.helper = helper;
          tag.labels ??= [];
          if (!manager.has(key)) manager.set(key, tag);
        }
        for (const [key, tag] of Array.from(manager.entries())) {
          if (tag.documentToken !== args.documentToken || !currentVersions.has(tag.versionId)) removeOverlay(key, tag);
        }
        for (const measurement of args.measurements) {
          const key = overlayKey(args.documentToken, measurement.versionId);
          const previous = manager.get(key);
          if (previous) removeOverlay(key, previous);
          const first = new Vector3(...measurement.firstMm.map(value => value / 1000));
          const second = new Vector3(...measurement.secondMm.map(value => value / 1000));
          const direction = new Vector3(...measurement.direction);
          const normal = new Vector3(...measurement.normal);
          const offset = new Vector2(...measurement.offsetMm.map(value => value / 1000));
          let displayOffset = offset;
          if (offset.length() < 0.0005) {
            const extent = args.bodyBoundsMm
              .filter(body => body.bodyIds.includes(measurement.firstBodyId) || body.bodyIds.includes(measurement.secondBodyId))
              .map(body => body.boundsMm)
              .filter(Boolean);
            const bounds = extent.length ? {
              min: [0, 1, 2].map(axis => Math.min(...extent.map(value => value.min[axis]))),
              max: [0, 1, 2].map(axis => Math.max(...extent.map(value => value.max[axis]))),
            } : undefined;
            const step = Math.max(measurement.distanceMm * 0.08, 2);
            const maxSpan = bounds ? Math.max(...bounds.max.map((value, axis) => value - bounds.min[axis])) : 0;
            const distances = Array.from(new Set([step, maxSpan * 0.25, maxSpan * 0.5, maxSpan * 0.75, maxSpan, maxSpan + step].filter(value => value >= step))).sort((a, b) => a - b);
            const outsideDistance = point => bounds ? Math.hypot(...point.map((value, axis) => Math.max(bounds.min[axis] - value, 0, value - bounds.max[axis]))) : 0;
            let best;
            for (const distanceMm of distances) {
              for (const candidate of [[distanceMm, 0], [-distanceMm, 0], [0, distanceMm], [0, -distanceMm]]) {
                const candidatePath = makeAxisAlignedMeasurementPath(first, second, direction, normal, new Vector2(candidate[0] / 1000, candidate[1] / 1000));
                const startMm = candidatePath[1].toArray().map(value => value * 1000);
                const endMm = candidatePath[3].toArray().map(value => value * 1000);
                const clearance = Math.min(outsideDistance(startMm), outsideDistance(endMm));
                if (!best || clearance > best.clearance) best = { candidate, clearance, path: candidatePath };
                if (clearance > 0.01) {
                  displayOffset = new Vector2(candidate[0] / 1000, candidate[1] / 1000);
                  break;
                }
              }
              if (displayOffset !== offset) break;
            }
            if (displayOffset === offset && best && best.clearance > 0) {
              displayOffset = new Vector2(best.candidate[0] / 1000, best.candidate[1] / 1000);
            }
            if (displayOffset === offset) displayOffset = new Vector2(0, step / 1000);
          }
          const path = makeAxisAlignedMeasurementPath(first, second, direction, normal, displayOffset);
          const linePairs = [[path[0], path[1]], [path[1], path[3]], [path[3], path[4]]];
          const helpers = linePairs
            .filter(([start, end]) => start.distanceToSquared(end) > 1e-16)
            .map(([start, end]) => {
              const helper = new LineSegmentHelper(this);
              helper.p1.copy(start);
              helper.p2.copy(end);
              return helper;
            });
          const helper = helpers.find(candidate => candidate.p1.distanceToSquared(path[1]) < 1e-16
            && candidate.p2.distanceToSquared(path[3]) < 1e-16);
          const labelPoint = path[1].clone().add(path[3]).multiplyScalar(0.5);
          const labels = viewports.map(viewport => {
            const label = document.createElement('div');
            label.dataset.plasticityMcpDistance = String(measurement.versionId);
            label.textContent = measurement.distanceMm.toFixed(2) + ' mm';
            Object.assign(label.style, {
              position: 'absolute',
              zIndex: '30',
              pointerEvents: 'none',
              whiteSpace: 'nowrap',
              transform: 'translate(-50%, -120%)',
              padding: '2px 6px',
              borderRadius: '4px',
              border: '1px solid rgba(183, 243, 151, 0.7)',
              color: '#eef4f0',
              background: 'rgba(10, 13, 16, 0.9)',
              font: '600 12px ui-sans-serif, system-ui, sans-serif',
              lineHeight: '16px',
            });
            viewport.container.append(label);
            return { viewport, label };
          });
          const tag = {
            documentToken: args.documentToken,
            versionId: measurement.versionId,
            helper,
            helpers,
            labels: labels.map(entry => entry.label),
            frameId: undefined,
          };
          helper.userData.plasticityMcpMeasurementOverlay = tag;
          for (const lineHelper of helpers) lineHelper.userData.plasticityMcpMeasurementOverlay = tag;
          manager.set(key, tag);
          for (const lineHelper of helpers) {
            this.helpers.add(lineHelper);
            lineHelper.render();
            lineHelper.line.material.color.setHex(0xb7f397);
            lineHelper.line.material.depthTest = false;
            lineHelper.line.material.depthWrite = false;
            lineHelper.line.material.linewidth = 2;
            lineHelper.line.renderOrder = 1000;
            lineHelper.line.material.needsUpdate = true;
          }
          const updateLabels = () => {
            if (manager.get(key) !== tag) {
              for (const entry of labels) entry.label.remove();
              return;
            }
            for (const { viewport, label } of labels) {
              const camera = viewport.camera;
              camera.updateMatrixWorld(true);
              const point = labelPoint.clone().project(camera);
              const width = viewport.container.clientWidth;
              const height = viewport.container.clientHeight;
              const visible = width > 0 && height > 0 && point.z >= -1 && point.z <= 1
                && point.x >= -1 && point.x <= 1 && point.y >= -1 && point.y <= 1;
              label.style.display = visible ? 'block' : 'none';
              if (visible) {
                label.style.left = ((point.x + 1) * width / 2) + 'px';
                label.style.top = ((1 - point.y) * height / 2) + 'px';
              }
            }
            tag.frameId = requestAnimationFrame(updateLabels);
          };
          // Hidden renderers may suspend RAF. Keep an explicit refresh without
          // starting a second animation loop when a caller advances the camera.
          tag.refreshLabels = () => {
            if (tag.frameId !== undefined) cancelAnimationFrame(tag.frameId);
            updateLabels();
          };
          tag.refreshLabels();
        }
        for (const viewport of viewports) viewport.setNeedsRender();
      }`, ["LineSegmentHelper", "Vector3", "Vector2", "makeAxisAlignedMeasurementPath"], [{
        documentToken: state.documentToken,
        measurements: measurements.map((measurement) => ({
          versionId: measurement.versionId,
          firstMm: measurement.first.positionMm,
          secondMm: measurement.second.positionMm,
          firstBodyId: measurement.first.bodyId,
          secondBodyId: measurement.second.bodyId,
          direction: measurement.direction,
          normal: measurement.normal,
          offsetMm: measurement.offsetMm.slice(0, 2),
          distanceMm: measurement.distanceMm
        })),
        bodyBoundsMm: state.bodies.flatMap((body) => body.boundsMm ? [{ bodyIds: [body.id], boundsMm: body.boundsMm }] : [])
      }]);
      this.measurementOverlaySignature = signature;
    }
    return state;
  }
  async measurePointDistance(first, second, revision) {
    return measurePointDistance(await this.state(), first, second, revision);
  }
  async measurePointToLinearEdge(point, edge, revision) {
    return measurePointToLinearEdge(await this.state(), point, edge, revision);
  }
  async measurePointToSampledCurveEdge(point, edgeReference, revision, requestedToleranceMm = 0.01, maxSegments = 2048) {
    const before = await this.assertRevision(revision);
    if (!Number.isFinite(requestedToleranceMm) || requestedToleranceMm <= 0) throw new Error("Curve approximation tolerance must be positive and finite");
    if (!Number.isInteger(maxSegments) || maxSegments < 64 || maxSegments > 8192) throw new Error("Curve approximation maxSegments must be an integer from 64 to 8192");
    const body = before.bodies.find((candidate) => candidate.id === edgeReference.bodyId);
    let expectedCurveType;
    if ("edgeId" in edgeReference) {
      const edge = body?.edges.find((candidate) => candidate.id === edgeReference.edgeId);
      if (!edge) throw new Error(`Unknown current B-Rep edge: ${edgeReference.bodyId}:${edgeReference.edgeId}`);
      if (edge.line || edge.circle) throw new Error("Sampled curved-edge measurement only accepts non-linear, non-circular B-Rep edges; use the exact line or circle measurement tool");
      expectedCurveType = edge.curveType;
    } else {
      if (body?.type !== "Wire") throw new Error(`Curved Wire segment reference requires a current Wire body: ${edgeReference.bodyId}`);
      if (!Number.isInteger(edgeReference.segmentEntityId) || edgeReference.segmentEntityId <= 0) throw new Error("Wire segment entity ID must be a positive integer");
    }
    const sampled = await this.runtime.readNative(nativeFunction`function (args) {
      const mm = value => value * 1000;
      const vector = value => [mm(value.x), mm(value.y), mm(value.z)];
      const pointSegmentDistance = (point, first, second) => {
        const dx = second.x - first.x, dy = second.y - first.y, dz = second.z - first.z;
        const length2 = dx * dx + dy * dy + dz * dz;
        const t = length2 === 0 ? 0 : Math.max(0, Math.min(1, ((point.x - first.x) * dx + (point.y - first.y) * dy + (point.z - first.z) * dz) / length2));
        return Math.hypot(point.x - (first.x + dx * t), point.y - (first.y + dy * t), point.z - (first.z + dz * t));
      };
      let item;
      for (const [versionId, candidate] of nativeApi.geo.geometryModel) {
        if (nativeApi.db.lookupStableId(versionId) === args.reference.bodyId) { item = candidate; break; }
      }
      if (!item) throw new Error('Curved-edge body is no longer current: ' + args.reference.bodyId);
      let nativeEdge;
      if (args.reference.kind === 'wire-segment') {
        if (item.view?.constructor?.name !== 'Wire') throw new Error('Curved segment source is no longer a Wire: ' + args.reference.bodyId);
        for (const segmentView of Array.from(item.view.segments ?? [])) {
          const candidate = nativeApi.db.lookupTopologyItem(segmentView);
          if (Number(candidate?.Id?.()) === args.reference.segmentEntityId) { nativeEdge = candidate; break; }
        }
        if (!nativeEdge) throw new Error('Stale or unknown Wire segment: ' + args.reference.bodyId + ':' + args.reference.segmentEntityId);
      } else {
        if (!['Solid', 'Sheet'].includes(item.view?.constructor?.name)) throw new Error('Curved-edge measurement requires a current Solid or Sheet');
        const edgeViews = item.view.high?.edges;
        if (!edgeViews) throw new Error('Native B-Rep edge views are unavailable');
        const viewIndex = edgeViews.versionIds.indexOf(args.reference.edgeId);
        const edgeView = viewIndex >= 0 ? edgeViews.get(viewIndex) : null;
        if (!edgeView) throw new Error('Stale or unknown B-Rep edge: ' + args.reference.bodyId + ':' + args.reference.edgeId);
        const modelEdges = item.model?.GetEdges?.();
        for (let index = 0; index < (modelEdges?.Size?.() ?? 0); index++) {
          const candidate = modelEdges.Get(index);
          if (candidate.Id() === edgeView.entityId) { nativeEdge = candidate; break; }
        }
        if (!nativeEdge) throw new Error('Native B-Rep edge entity is unavailable');
      }
      const wrappedCurve = nativeEdge.GetCurve();
      const curve = wrappedCurve?.curve ?? wrappedCurve;
      const curveType = String(curve?.constructor?.name ?? 'Unknown');
      const nativeLength = nativeEdge.FindLength();
      const lengthMm = mm(typeof nativeLength === 'number' ? nativeLength : nativeLength?.length);
      if (!Number.isFinite(lengthMm) || lengthMm <= 0) throw new Error('Native curved-edge length is unavailable');
      const isLine = typeof nativeEdge.IsLine === 'function' ? Boolean(nativeEdge.IsLine()) : /line/i.test(curveType);
      const isCircle = typeof nativeEdge.IsCircle === 'function' && Boolean(nativeEdge.IsCircle());
      let segmentCount = 64;
      let maxObservedChordDeviationMm = 0;
      let samples = [];
      for (;;) {
        const nativePoints = Array.from({ length: segmentCount + 1 }, (_unused, index) => nativeEdge.GetPointAndTangent(index / segmentCount).position);
        maxObservedChordDeviationMm = 0;
        for (let index = 0; index < segmentCount; index++) {
          const midpoint = nativeEdge.GetPointAndTangent((index + 0.5) / segmentCount).position;
          maxObservedChordDeviationMm = Math.max(maxObservedChordDeviationMm, mm(pointSegmentDistance(midpoint, nativePoints[index], nativePoints[index + 1])));
        }
        samples = nativePoints.map((position, index) => ({ normalizedParameter: index / segmentCount, positionMm: vector(position) }));
        if (maxObservedChordDeviationMm <= args.requestedToleranceMm || segmentCount >= args.maxSegments) break;
        segmentCount = Math.min(segmentCount * 2, args.maxSegments);
      }
      return { curveType, lengthMm, isLine, isCircle, samples, maxObservedChordDeviationMm };
    }`, [], [{ reference: "edgeId" in edgeReference ? { kind: "brep-edge", bodyId: edgeReference.bodyId, edgeId: edgeReference.edgeId } : { kind: "wire-segment", bodyId: edgeReference.bodyId, segmentEntityId: edgeReference.segmentEntityId }, requestedToleranceMm, maxSegments }]);
    const after = await this.state();
    if (after.documentToken !== before.documentToken || after.revision !== before.revision) {
      throw new Error("Plasticity document changed while the curved-edge distance was being measured");
    }
    if (expectedCurveType !== void 0 && expectedCurveType !== sampled.curveType) throw new Error("Native curved-edge type no longer matches the current edge reference");
    if (sampled.isLine || sampled.isCircle) throw new Error("Sampled curved-edge measurement only accepts non-linear, non-circular B-Rep edges; use the exact line or circle measurement tool");
    return measurePointToSampledCurveEdge(after, point, edgeReference, revision, sampled.samples, {
      requestedToleranceMm,
      maxObservedChordDeviationMm: sampled.maxObservedChordDeviationMm
    }, "edgeId" in edgeReference ? void 0 : {
      bodyId: edgeReference.bodyId,
      segmentEntityId: edgeReference.segmentEntityId,
      curveType: sampled.curveType,
      lengthMm: sampled.lengthMm,
      linear: sampled.isLine,
      circular: sampled.isCircle
    });
  }
  async measurePointToCircularEdge(point, edge, revision) {
    const state = await this.state();
    if ("edgeId" in edge) return measurePointToCircularEdge(state, point, edge, revision);
    const inventory = await this.listCurveDirections();
    if (inventory.revision !== revision || inventory.documentToken !== state.documentToken) throw new Error("Circular Wire segment reference is stale");
    const curve = inventory.curves.find((candidate) => candidate.id === edge.bodyId);
    const segment = curve?.segments.find((candidate) => candidate.entityId === edge.segmentEntityId);
    if (!segment?.circleGeometry) throw new Error("Measurement Wire segment requires exact native circular B-Rep geometry");
    const geometry = {
      segmentEntityId: segment.entityId,
      lengthMm: segment.lengthMm,
      circleGeometry: segment.circleGeometry
    };
    return measurePointToCircularEdge(state, point, edge, revision, geometry);
  }
  async measurePointToPlanarFace(point, face, revision) {
    return measurePointToPlanarFace(await this.state(), point, face, revision);
  }
  async measurePlanarFaces(first, second, revision, angularToleranceDeg = 0.01) {
    return measurePlanarFaces(await this.state(), first, second, revision, angularToleranceDeg);
  }
  async measureParallelPlanarFaceClearance(first, second, revision) {
    return measureParallelPlanarFaceClearance(await this.state(), first, second, revision);
  }
  async measureNonparallelPlanarPolygonFaceClearance(first, second, revision) {
    return measureNonparallelPlanarPolygonFaceClearance(await this.state(), first, second, revision);
  }
  async measureLinearEdges(first, second, revision, angularToleranceDeg = 0.01) {
    return measureLinearEdges(await this.state(), first, second, revision, angularToleranceDeg);
  }
  async measureFastenerGripStack(layers, axis, revision, angularToleranceDeg = 0.01) {
    return measureFastenerGripStack(await this.state(), layers, axis, revision, angularToleranceDeg);
  }
  async analyzeEdgeCurvature(edges, revision) {
    const state = await this.assertRevision(revision);
    if (edges.length === 0) throw new Error("At least one edge is required for curvature analysis");
    const keys = edges.map((edge) => "edgeId" in edge ? `${edge.bodyId}:shell:${edge.edgeId}` : `${edge.bodyId}:wire:${edge.segmentEntityId}`);
    if (new Set(keys).size !== keys.length) throw new Error("Curvature edge references must be unique");
    const bodyVersions = /* @__PURE__ */ new Map();
    for (const reference of edges) {
      const body = state.bodies.find((candidate) => candidate.id === reference.bodyId);
      if (!body || !["Wire", "Solid", "Sheet"].includes(body.type)) {
        throw new Error(`Unknown current Wire, Solid, or Sheet body ID: ${reference.bodyId}`);
      }
      if (body.type === "Wire") {
        if (!("segmentEntityId" in reference)) {
          throw new Error(`Wire curvature reference ${reference.bodyId} requires a native segmentEntityId`);
        }
      } else {
        if (!("edgeId" in reference) || !body.edges.some((candidate) => candidate.id === reference.edgeId)) {
          throw new Error(`Unknown current edge ID ${"edgeId" in reference ? reference.edgeId : "(missing)"} on body ${reference.bodyId}`);
        }
      }
      bodyVersions.set(body.id, body.versionId);
    }
    const analyses = await this.runtime.readNative(nativeFunction`async function (evalCurvatureMeasurements, Measurement, Target, Landmark, args) {
      const selected = args.edges.map(reference => {
        let item;
        for (const [versionId, candidate] of nativeApi.geo.geometryModel) {
          if (nativeApi.db.lookupStableId(versionId) === reference.bodyId) { item = candidate; break; }
        }
        if (!item || !['Wire', 'Solid', 'Sheet'].includes(item.view?.constructor?.name)) {
          throw new Error('Unknown current Wire, Solid, or Sheet body ID: ' + reference.bodyId);
        }
        let entityId;
        if (item.view.constructor.name === 'Wire') {
          if (!Number.isInteger(reference.segmentEntityId)) throw new Error('Wire curvature reference requires a native segmentEntityId');
          const modelEdges = item.model?.GetEdges?.();
          for (let index = 0; index < (modelEdges?.Size?.() ?? 0); index += 1) {
            const modelEdge = modelEdges.Get(index);
            if (Number(modelEdge.Id()) === reference.segmentEntityId) { entityId = reference.segmentEntityId; break; }
          }
          if (!Number.isInteger(entityId)) throw new Error('Stale or unknown Wire segment: ' + reference.bodyId + ':' + reference.segmentEntityId);
        } else {
          const edgeIndex = item.view.high.edges.versionIds.indexOf(reference.edgeId);
          if (edgeIndex < 0) throw new Error('Stale or unknown shell edge: ' + reference.edgeId);
          entityId = Number(item.view.high.edges.get(edgeIndex).entityId);
        }
        return {
          reference,
          bodyVersionId: args.bodyVersions.find(candidate => candidate.bodyId === reference.bodyId)?.versionId,
          modelBodyId: Number(item.model.Id()),
          entityId,
        };
      });
      const measurements = selected.map(candidate => {
        const measurement = new Measurement();
        measurement.target = new Target(Landmark.Edge, candidate.entityId, candidate.modelBodyId);
        measurement.tmin = 0;
        measurement.tmax = 1;
        return measurement;
      });
      const evaluated = await evalCurvatureMeasurements(measurements, [], this.analyzer, undefined, undefined);
      if (evaluated.measurements.length !== selected.length || evaluated.views.length !== selected.length) {
        throw new Error('Plasticity curvature measurements and views are inconsistent');
      }
      const zeroTolerancePerMm = 1e-12;
      return selected.map((candidate, index) => {
        const view = evaluated.views[index];
        const edgeIds = Array.from(view.edgeIds ?? [], Number);
        const analysisIndex = edgeIds.findIndex(edgeId => edgeId === candidate.entityId);
        if (analysisIndex < 0 || !view.analyses?.[analysisIndex]) {
          throw new Error('Plasticity returned curvature data for an unexpected edge');
        }
        const analysis = view.analyses[analysisIndex];
        const spikes = Array.from(analysis.spikes ?? [], Number);
        if (spikes.length === 0 || spikes.length % 6 !== 0) {
          throw new Error('Plasticity returned malformed curvature samples');
        }
        const samples = [];
        for (let offset = 0; offset < spikes.length; offset += 6) {
          const positionMm = [spikes[offset] * 1000, spikes[offset + 1] * 1000, spikes[offset + 2] * 1000];
          const vectorPerMm = [spikes[offset + 3] / 1000, spikes[offset + 4] / 1000, spikes[offset + 5] / 1000];
          const curvaturePerMm = Math.hypot(...vectorPerMm);
          if (![...positionMm, ...vectorPerMm, curvaturePerMm].every(Number.isFinite)) {
            throw new Error('Plasticity returned a non-finite curvature sample');
          }
          samples.push({ positionMm, vectorPerMm, curvaturePerMm });
        }
        let minimum = samples[0];
        let maximum = samples[0];
        let sum = 0;
        let minimumPositive = Infinity;
        let containsZeroCurvature = false;
        for (const sample of samples) {
          if (sample.curvaturePerMm < minimum.curvaturePerMm) minimum = sample;
          if (sample.curvaturePerMm > maximum.curvaturePerMm) maximum = sample;
          sum += sample.curvaturePerMm;
          if (sample.curvaturePerMm <= zeroTolerancePerMm) containsZeroCurvature = true;
          else minimumPositive = Math.min(minimumPositive, sample.curvaturePerMm);
        }
        return {
          edge: candidate.reference,
          bodyVersionId: candidate.bodyVersionId,
          measurementSource: 'native-brep-100-samples',
          sampleCount: samples.length,
          minimumCurvaturePerMm: minimum.curvaturePerMm,
          maximumCurvaturePerMm: maximum.curvaturePerMm,
          meanCurvaturePerMm: sum / samples.length,
          minimumCurvatureAtMm: minimum.positionMm,
          maximumCurvatureAtMm: maximum.positionMm,
          maximumCurvatureVectorPerMm: maximum.vectorPerMm,
          minimumRadiusOfCurvatureMm: maximum.curvaturePerMm > zeroTolerancePerMm ? 1 / maximum.curvaturePerMm : null,
          maximumFiniteRadiusOfCurvatureMm: Number.isFinite(minimumPositive) ? 1 / minimumPositive : null,
          containsZeroCurvature,
        };
      });
    }`, ["evalCurvatureMeasurements", "CurvatureMeasurement", "Target", "TopologyLandmark"], [{
      edges,
      bodyVersions: [...bodyVersions].map(([bodyId, versionId]) => ({ bodyId, versionId }))
    }]);
    return { documentToken: state.documentToken, revision: state.revision, analyses };
  }
  async analyzeFaceDraft(faces, pullDirection, minimumDraftDeg, samplesPerDirection, revision) {
    const before = await this.assertRevision(revision);
    requireTopologySelection(before, faces, "face");
    const invalidBodies = [...new Set(faces.map((reference) => reference.bodyId))].filter((bodyId) => {
      const type = before.bodies.find((body) => body.id === bodyId)?.type;
      return type !== "Solid" && type !== "Sheet";
    });
    if (invalidBodies.length > 0) throw new Error(`Face draft analysis requires current Solid or Sheet bodies: ${invalidBodies.join(", ")}`);
    if (!Number.isFinite(minimumDraftDeg) || minimumDraftDeg <= 0 || minimumDraftDeg >= 90) {
      throw new Error("Minimum draft angle must be greater than 0 and less than 90 degrees");
    }
    if (!Number.isInteger(samplesPerDirection) || samplesPerDirection < 3 || samplesPerDirection > 32) {
      throw new Error("Draft samples per direction must be an integer from 3 through 32");
    }
    const unitPullDirection = normalize(pullDirection, "Draft pull direction");
    const bodyVersions = new Map(before.bodies.map((body) => [body.id, body.versionId]));
    const native = await this.runtime.readNative(nativeFunction`function (args) {
      const mm = value => value * 1000;
      const vectorMm = value => [mm(value.x), mm(value.y), mm(value.z)];
      const direction = value => [Number(value.x), Number(value.y), Number(value.z)];
      const result = [];
      for (const reference of args.faces) {
        let found;
        for (const [versionId, item] of nativeApi.geo.geometryModel) {
          if (nativeApi.db.lookupStableId(versionId) === reference.bodyId) { found = [versionId, item]; break; }
        }
        if (!found || !['Solid', 'Sheet'].includes(found[1].view?.constructor?.name)) {
          throw new Error('Unknown current draft-analysis body ID: ' + reference.bodyId);
        }
        const [versionId, item] = found;
        const faceViews = item.view.high.faces;
        const viewIndex = faceViews.versionIds.indexOf(reference.faceId);
        if (viewIndex < 0) throw new Error('Unknown current draft-analysis face: ' + reference.bodyId + ':' + reference.faceId);
        const entityId = Number(faceViews.get(viewIndex).entityId);
        const nativeFaces = item.model.GetFaces();
        let face;
        for (let index = 0; index < nativeFaces.Size(); index += 1) {
          const candidate = nativeFaces.Get(index);
          if (Number(candidate.Id()) === entityId) { face = candidate; break; }
        }
        if (!face) throw new Error('Native draft-analysis face is unavailable: ' + reference.bodyId + ':' + reference.faceId);
        const grid = Array.from(face.EvalGrid(args.samplesPerDirection, args.samplesPerDirection), Number);
        if (grid.length === 0 || grid.length % 3 !== 0 || !grid.every(Number.isFinite)) {
          throw new Error('Plasticity returned malformed native face samples');
        }
        const seed = face.FindUVMidpoint();
        const NativeVector = seed?.position?.constructor;
        if (typeof NativeVector !== 'function') throw new Error('Plasticity native Vector constructor is unavailable');
        const samples = [];
        for (let offset = 0; offset < grid.length; offset += 3) {
          const requested = new NativeVector(grid[offset], grid[offset + 1], grid[offset + 2]);
          const uv = face.FindPointNear(requested);
          const evaluated = face.EvalNormal(uv.u, uv.v);
          const positionMm = vectorMm(evaluated.position);
          const normal = direction(evaluated.normal);
          if (![...positionMm, ...normal].every(Number.isFinite)) {
            throw new Error('Plasticity returned non-finite native face-normal data');
          }
          samples.push({ positionMm, normal });
        }
        result.push({
          face: reference,
          bodyVersionId: Number(versionId),
          surfaceType: String(face.GetSurface()?.surface?.constructor?.name ?? 'Unknown'),
          samples,
        });
      }
      return result;
    }`, [], [{ faces, samplesPerDirection }]);
    const after = await this.state();
    if (after.documentToken !== before.documentToken || after.revision !== before.revision) {
      throw new Error("Plasticity document changed during native face draft analysis");
    }
    if (native.length !== faces.length) throw new Error("Native face draft result count does not match the request");
    const analyses = native.map((entry, index) => {
      const reference = faces[index];
      if (entry.face.bodyId !== reference.bodyId || entry.face.faceId !== reference.faceId || entry.bodyVersionId !== bodyVersions.get(reference.bodyId)) {
        throw new Error(`Native face draft identity mismatch for ${reference.bodyId}:${reference.faceId}`);
      }
      return summarizeFaceDraftSamples(entry, unitPullDirection, minimumDraftDeg);
    });
    return {
      documentToken: after.documentToken,
      revision: after.revision,
      pullDirection: unitPullDirection,
      minimumDraftDeg,
      samplesPerDirection,
      analyses,
      limitation: "Native B-Rep normals are evaluated at a finite grid of interior face points; extrema between samples, mold parting, release paths, and print support requirements are not proven."
    };
  }
  async analyzeSurfaceContinuity(edges, revision, positionToleranceMm = 0.01, normalAngleToleranceDeg = 0.1, relativeCurvatureTolerance = 0.05) {
    const state = await this.assertRevision(revision);
    if (edges.length === 0) throw new Error("At least one edge is required for surface continuity analysis");
    const keys = edges.map((edge) => `${edge.bodyId}:${edge.edgeId}`);
    if (new Set(keys).size !== keys.length) throw new Error("Surface continuity edge references must be unique");
    requirePositiveFinite3(positionToleranceMm, "Position tolerance");
    requirePositiveFinite3(normalAngleToleranceDeg, "Normal angle tolerance");
    requirePositiveFinite3(relativeCurvatureTolerance, "Relative curvature tolerance");
    const bodyVersions = /* @__PURE__ */ new Map();
    for (const reference of edges) {
      const body = state.bodies.find((candidate) => candidate.id === reference.bodyId);
      if (!body || body.type !== "Solid" && body.type !== "Sheet") {
        throw new Error(`Unknown current Solid or Sheet body ID: ${reference.bodyId}`);
      }
      const edge = body.edges.find((candidate) => candidate.id === reference.edgeId);
      if (!edge) throw new Error(`Unknown current edge ID ${reference.edgeId} on body ${reference.bodyId}`);
      if (edge.faceIds.length !== 2) {
        throw new Error(`Surface continuity edge ${reference.edgeId} on body ${reference.bodyId} must have exactly two adjacent faces`);
      }
      bodyVersions.set(body.id, body.versionId);
    }
    const tolerances = {
      positionMm: positionToleranceMm,
      normalAngleDeg: normalAngleToleranceDeg,
      relativeCurvature: relativeCurvatureTolerance
    };
    const analyses = await this.runtime.readNative(nativeFunction`async function (Factory, ContinuityType, evalSurfaceContinuityMeasurements, Refresh, args) {
      const selected = args.edges.map(reference => {
        let item;
        for (const [versionId, candidate] of nativeApi.geo.geometryModel) {
          if (nativeApi.db.lookupStableId(versionId) === reference.bodyId) { item = candidate; break; }
        }
        if (!item || !['Solid', 'Sheet'].includes(item.view?.constructor?.name)) {
          throw new Error('Unknown current Solid or Sheet body ID: ' + reference.bodyId);
        }
        const edgeIndex = item.view.high.edges.versionIds.indexOf(reference.edgeId);
        if (edgeIndex < 0) throw new Error('Stale or unknown edge: ' + reference.edgeId);
        const edge = item.view.high.edges.get(edgeIndex);
        const faceId = topologyId => {
          for (let index = 0; index < item.view.high.faces.versionIds.length; index += 1) {
            const face = item.view.high.faces.get(index);
            if (Number(face.entityId) === Number(topologyId)) return item.view.high.faces.versionIds[index];
          }
          return null;
        };
        return {
          reference,
          bodyVersionId: args.bodyVersions.find(candidate => candidate.bodyId === reference.bodyId)?.versionId,
          modelBodyId: Number(item.model.Id()),
          entityId: Number(edge.entityId),
          edge,
          faceId,
        };
      });
      const factory = new Factory(this);
      factory.g0Tolerance = args.tolerances.positionMm / 1000;
      factory.g1ToleranceDegrees = args.tolerances.normalAngleDeg;
      factory.g2Tolerance = args.tolerances.relativeCurvature;
      factory.continuity = ContinuityType.G2;
      factory.edges = selected.map(candidate => candidate.edge);
      const measurements = await factory.calculate();
      const evaluated = await evalSurfaceContinuityMeasurements(measurements, [], this.analyzer, undefined, undefined);
      if (evaluated.measurements.length !== evaluated.views.length) {
        throw new Error('Plasticity continuity measurements and views are inconsistent');
      }
      const vectorMm = value => [Number(value.x) * 1000, Number(value.y) * 1000, Number(value.z) * 1000];
      return evaluated.measurements.map((measurement, index) => {
        const view = evaluated.views[index];
        const selectedEdge = selected.find(candidate =>
          candidate.modelBodyId === Number(measurement.referenceEdge?.bodyId)
          && candidate.entityId === Number(measurement.referenceEdge?.topologyId));
        if (!selectedEdge) throw new Error('Plasticity returned continuity data for an unexpected edge');
        const firstFaceId = selectedEdge.faceId(measurement.referenceFace?.topologyId);
        const secondFaceId = selectedEdge.faceId(measurement.targetFace?.topologyId);
        if (!firstFaceId || !secondFaceId) throw new Error('Plasticity returned an unknown adjacent face');
        const maximumPositionDeviationMm = Number(view.g0max) * 1000;
        const maximumNormalAngleDeviationDeg = Number(view.g1max) * 180 / Math.PI;
        const maximumRelativeCurvatureDeviation = Number(view.g2max);
        if (![maximumPositionDeviationMm, maximumNormalAngleDeviationDeg, maximumRelativeCurvatureDeviation].every(Number.isFinite)) {
          throw new Error('Plasticity returned a non-finite continuity deviation');
        }
        const G0 = maximumPositionDeviationMm <= args.tolerances.positionMm;
        const G1 = G0 && maximumNormalAngleDeviationDeg <= args.tolerances.normalAngleDeg;
        const G2 = G1 && maximumRelativeCurvatureDeviation <= args.tolerances.relativeCurvature;
        return {
          edge: selectedEdge.reference,
          adjacentFaces: [
            { bodyId: selectedEdge.reference.bodyId, faceId: firstFaceId },
            { bodyId: selectedEdge.reference.bodyId, faceId: secondFaceId },
          ],
          bodyVersionId: selectedEdge.bodyVersionId,
          measurementSource: 'native-brep-100-samples',
          sampleCount: Number(Refresh.Samples),
          maximumPositionDeviationMm,
          maximumPositionDeviationAtMm: vectorMm(view.g0maxBase),
          maximumNormalAngleDeviationDeg,
          maximumNormalAngleDeviationAtMm: vectorMm(view.g1maxBase),
          maximumRelativeCurvatureDeviation,
          maximumRelativeCurvatureDeviationAtMm: vectorMm(view.g2maxBase),
          tolerances: args.tolerances,
          passes: { G0, G1, G2 },
          achievedContinuity: G2 ? 'G2' : G1 ? 'G1' : G0 ? 'G0' : 'discontinuous',
        };
      });
    }`, ["MeasureContinuityFactory", "ContinuityType", "evalSurfaceContinuityMeasurements", "EvalSurfaceContinuityMeasurements_refresh"], [{
      edges,
      tolerances,
      bodyVersions: [...bodyVersions].map(([bodyId, versionId]) => ({ bodyId, versionId }))
    }]);
    return { documentToken: state.documentToken, revision: state.revision, analyses };
  }
  async listMeasurements() {
    const state = await this.state();
    return { documentToken: state.documentToken, revision: state.revision, measurements: state.measurements ?? [] };
  }
  async listSectionAnalyses() {
    const state = await this.state();
    return { documentToken: state.documentToken, revision: state.revision, sectionAnalyses: state.sectionAnalyses ?? [] };
  }
  async createSectionAnalysis(originMm, normal, xDirection, name, revision) {
    const current = await this.assertRevision(revision);
    const unitNormal = normalize(normal, "Section analysis normal");
    const preferredX = xDirection ?? leastParallelWorldAxis(unitNormal);
    const frame = frameFromOriginNormalX(originMm, unitNormal, preferredX);
    if ((current.sectionAnalyses ?? []).length > 0) {
      throw new Error("Plasticity already has an active section analysis; delete it before creating another");
    }
    await this.runtime.mutate(`function (SectionAnalysisFactory, Vector3, Matrix4, args) {
      const viewports = Array.from(this.viewports ?? []);
      if (viewports.length === 0 || !this.shading) throw new Error('Plasticity does not expose a usable section-analysis viewport');
      if (this.shading.isSectioned) throw new Error('Plasticity already has an active section analysis; delete it before creating another');
      const section = new SectionAnalysisFactory(this).section;
      const point = new Vector3(...args.point);
      const normal = new Vector3(...args.normal).negate().normalize();
      section.position.copy(point);
      section.originalPosition.copy(point);
      section.plane.setFromNormalAndCoplanarPoint(normal, point);
      section.originalPlane.copy(section.plane);
      section.name = args.name ?? '';
      section.visible = true;
      section.helper.worldPosition.copy(point);
      if (args.xDirection) {
        const x = new Vector3(...args.xDirection).addScaledVector(normal, -new Vector3(...args.xDirection).dot(normal)).normalize();
        const y = new Vector3().crossVectors(normal, x).normalize();
        section.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(normal, x, y));
      }
      section.updateMatrixWorld(true);
      this.shading.section = section;
      for (const viewport of viewports) viewport.setNeedsRender();
      return section.versionId;
    }`, ["SectionAnalysisFactory", "Vector3", "Matrix4"], [{
      point: frame.originMm.map(millimetersToMeters),
      normal: frame.normal,
      xDirection: frame.xDirection,
      name: name ?? null
    }]);
    return await this.state();
  }
  async deleteSectionAnalysis(id, revision) {
    const state = await this.assertRevision(revision);
    if (!(state.sectionAnalyses ?? []).some((section) => section.id === id)) {
      throw new Error(`Unknown current section analysis ID: ${id}`);
    }
    await this.runtime.mutate(`function (args) {
      const active = this.shading?.section;
      if (!active || Number(active.versionId) !== args.id) throw new Error('Unknown active section analysis ID: ' + args.id);
      this.shading.section = null;
      for (const viewport of this.viewports ?? []) viewport.setNeedsRender();
    }`, [], [{ id }]);
    return await this.state();
  }
  async createVertexDistanceMeasurement(first, second, name, revision) {
    const state = await this.assertRevision(revision);
    requireVertexReference(state, first, "first");
    requireVertexReference(state, second, "second");
    if (first.bodyId === second.bodyId && first.vertexId === second.vertexId) {
      throw new Error("Distance measurement vertices must be different");
    }
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      const editor = this;
      const wanted = new Map(args.vertices.map(reference => [reference.bodyId + ':' + reference.vertexId, reference]));
      const matches = new Map();
      for (const entry of nativeApi.pointSnapEntries()) {
        for (let index = 0; index < (entry.positions?.length ?? 0) / 3; index += 1) {
          const snap = entry.lookup(index);
          if (!['Snaps_ShellVertexSnap', 'ShellVertexSnap'].includes(snap?.constructor?.name)) continue;
          const bodyId = nativeApi.db.lookupStableId(snap.item?.versionId);
          const vertexId = snap.model?.Id?.();
          const key = bodyId + ':' + vertexId;
          if (wanted.has(key) && !matches.has(key)) matches.set(key, snap);
        }
      }
      const snaps = args.vertices.map(reference => matches.get(reference.bodyId + ':' + reference.vertexId));
      if (snaps.some(snap => !snap)) throw new Error('Plasticity vertex snaps are unavailable for the requested measurement');
      let failure;
      const command = new this.commands.MeasureDistanceCommand(this);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor);
          factory.p1(snaps[0].position, snaps[0]);
          factory.p2(snaps[1].position, snaps[1]);
          const measurement = await factory.calculate();
          if (args.name) measurement.userData.name = args.name;
          await editor.measurements.update([measurement], [], []);
          for (const viewport of editor.viewports ?? []) viewport.setNeedsRender();
          return measurement;
        } catch (error) {
          failure = error;
          throw error;
        }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["PointToPointMeasurementFactory"], [{ vertices: [first, second], name: name ?? null }]);
    return await this.state();
  }
  async createTopologyDistanceMeasurement(first, second, name, revision) {
    const state = await this.assertRevision(revision);
    for (const [index, reference] of [first, second].entries()) {
      const body = state.bodies.find((candidate) => candidate.id === reference.bodyId);
      if (!body || !["Solid", "Sheet"].includes(body.type)) {
        throw new Error(`Topology distance point ${index + 1} requires a current Solid or Sheet body: ${reference.bodyId}`);
      }
    }
    const measured = measurePointDistance(state, first, second, revision);
    if (measured.distanceMm <= 1e-9) throw new Error("Distance measurement topology points must be different");
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      const editor = this;
      const findItem = bodyId => {
        for (const [versionId, item] of nativeApi.geo.geometryModel) {
          if (nativeApi.db.lookupStableId(versionId) === bodyId) return item;
        }
        throw new Error('Unknown current body ID: ' + bodyId);
      };
      const entityId = (reference, item) => {
        if (reference.type === 'vertex') return reference.vertexId;
        const collection = reference.type === 'edge-midpoint' ? item.view?.high?.edges : item.view?.high?.faces;
        const stableId = reference.type === 'edge-midpoint' ? reference.edgeId : reference.faceId;
        const index = collection?.versionIds?.indexOf(stableId) ?? -1;
        if (index < 0) throw new Error('Stale or unknown topology reference: ' + stableId);
        return Number(collection.get(index).entityId);
      };
      const wanted = args.points.map(reference => {
        const item = findItem(reference.bodyId);
        return { reference, entityId: entityId(reference, item) };
      });
      const snaps = wanted.map(({ reference, entityId }) => {
        for (const entry of nativeApi.pointSnapEntries()) {
          for (let index = 0; index < (entry.positions?.length ?? 0) / 3; index += 1) {
            const candidate = entry.lookup(index);
            if (nativeApi.db.lookupStableId(candidate?.item?.versionId) !== reference.bodyId) continue;
            if (reference.type === 'vertex'
              && ['Snaps_ShellVertexSnap', 'ShellVertexSnap'].includes(candidate?.constructor?.name)
              && Number(candidate.model?.Id?.()) === entityId) return candidate;
            if (reference.type === 'edge-midpoint'
              && candidate?.constructor?.name === 'EdgePointSnap'
              && Number(candidate.model?.Id?.()) === entityId) return candidate;
            if (reference.type === 'face-center'
              && ['Snaps_FaceCenterPointSnap', 'FaceCenterPointSnap'].includes(candidate?.constructor?.name)
              && Number(candidate.faceSnap?.model?.Id?.()) === entityId) return candidate;
          }
        }
        throw new Error('Plasticity topology snap is unavailable for ' + reference.type + ' on body ' + reference.bodyId);
      });
      let failure;
      const command = new this.commands.MeasureDistanceCommand(this);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor);
          factory.p1(snaps[0].position, snaps[0]);
          factory.p2(snaps[1].position, snaps[1]);
          const measurement = await factory.calculate();
          if (args.name) measurement.userData.name = args.name;
          await editor.measurements.update([measurement], [], []);
          for (const viewport of editor.viewports ?? []) viewport.setNeedsRender();
          return measurement;
        } catch (error) {
          failure = error;
          throw error;
        }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["PointToPointMeasurementFactory"], [{ points: [first, second], name: name ?? null }]);
    return await this.state();
  }
  async createRadiusMeasurement(edge, name, revision) {
    const state = await this.assertRevision(revision);
    const body = state.bodies.find((candidate) => candidate.id === edge.bodyId);
    if (!body || !["Wire", "Solid", "Sheet"].includes(body.type)) {
      throw new Error(`Unknown current Wire, Solid, or Sheet body ID: ${edge.bodyId}`);
    }
    if (body.type === "Wire") {
      if (!("segmentEntityId" in edge)) {
        throw new Error(`Wire radius measurement ${edge.bodyId} requires a native segmentEntityId`);
      }
    } else {
      if (!("edgeId" in edge)) throw new Error(`Solid or Sheet radius measurement ${edge.bodyId} requires an edgeId`);
      const currentEdge = body.edges.find((candidate) => candidate.id === edge.edgeId);
      if (!currentEdge) throw new Error(`Unknown current edge ID ${edge.edgeId} on body ${edge.bodyId}`);
      if (!currentEdge.circle) throw new Error(`Radius measurement requires a circular edge: ${edge.bodyId}:${edge.edgeId}`);
    }
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      const editor = this;
      let item;
      for (const [versionId, candidate] of nativeApi.geo.geometryModel) {
        if (nativeApi.db.lookupStableId(versionId) === args.edge.bodyId) { item = candidate; break; }
      }
      if (!item || !['Wire', 'Solid', 'Sheet'].includes(item.view?.constructor?.name)) {
        throw new Error('Unknown current Wire, Solid, or Sheet body ID: ' + args.edge.bodyId);
      }
      let entityId;
      let modelEdge;
      const modelEdges = item.model?.GetEdges?.();
      if (item.view.constructor.name === 'Wire') {
        if (!Number.isInteger(args.edge.segmentEntityId)) throw new Error('Wire radius measurement requires a native segmentEntityId');
        entityId = args.edge.segmentEntityId;
      } else {
        const edgeIndex = item.view.high.edges.versionIds.indexOf(args.edge.edgeId);
        if (edgeIndex < 0) throw new Error('Stale or unknown shell edge: ' + args.edge.edgeId);
        entityId = Number(item.view.high.edges.get(edgeIndex).entityId);
      }
      for (let index = 0; index < (modelEdges?.Size?.() ?? 0); index += 1) {
        const candidate = modelEdges.Get(index);
        if (Number(candidate.Id()) === entityId) { modelEdge = candidate; break; }
      }
      if (!modelEdge) throw new Error('Stale or unknown native edge: ' + args.edge.bodyId + ':' + entityId);
      if (!modelEdge.IsCircle()) throw new Error('Radius measurement requires a circular edge');
      const snap = nativeApi.findRadiusSnap(item, args.edge.bodyId, entityId);
      if (!snap) throw new Error('Plasticity circular-edge snap is unavailable for the requested radius measurement');
      let failure;
      const command = new this.commands.MeasureRadiusCommand(this);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor);
          factory.snap = snap;
          const measurement = await factory.calculate();
          if (args.name) measurement.userData.name = args.name;
          await editor.measurements.update([measurement], [], []);
          for (const viewport of editor.viewports ?? []) viewport.setNeedsRender();
          return measurement;
        } catch (error) {
          failure = error;
          throw error;
        }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["RadialMeasurementFactory"], [{ edge, name: name ?? null }]);
    return await this.state();
  }
  async deleteMeasurement(id, revision) {
    const state = await this.assertRevision(revision);
    if (!(state.measurements ?? []).some((measurement) => measurement.id === id)) {
      throw new Error(`Unknown current measurement ID: ${id}`);
    }
    await this.runtime.mutate(nativeFunction`async function (RemoveMeasurementCommand, args) {
      const measurement = this.measurements.lookupByStableId(args.id);
      if (!measurement) throw new Error('Unknown measurement ID: ' + args.id);
      this.selection.selected.removeAll();
      nativeApi.selection.addMeasurement(measurement);
      let failure;
      const command = new RemoveMeasurementCommand(this);
      command.remember = false;
      const execute = command.execute.bind(command);
      command.execute = async function () {
        try { return await execute(); }
        catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
      for (const viewport of this.viewports ?? []) viewport.setNeedsRender();
    }`, ["RemoveMeasurementCommand"], [{ id }]);
    return await this.state();
  }
  async listInstances() {
    const state = await this.state();
    return { documentToken: state.documentToken, revision: state.revision, instances: state.instances ?? [] };
  }
  async createInstance(bodyId, translationMm, revision) {
    const state = await this.assertRevision(revision);
    if (!state.bodies.some((body) => body.id === bodyId)) throw new Error(`Unknown current body ID: ${bodyId}`);
    await this.runtime.mutate(nativeFunction`async function (CreateFactory, MoveFactory, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new this.commands.GroupSelectedCommand(this);
      command.remember = false;
      command.execute = async function () {
        try {
          const create = new CreateFactory(editor).resource(this);
          create.items = [find(args.bodyId)];
          const result = await create.commit();
          const created = Array.isArray(result) ? result : [result].filter(Boolean);
          if (created.length !== 1 || created[0]?.constructor?.name !== 'InstanceEmpty') {
            throw new Error('Plasticity did not create exactly one native instance');
          }
          if (args.translation.some(value => value !== 0)) {
            const move = new MoveFactory(editor).resource(this);
            move.empties = created;
            move.move.fromArray(args.translation);
            await move.commit();
          }
          return created;
        } catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["CreateInstanceFactory", "MoveItemAndEmptyFactory"], [{ bodyId, translation: toMeters(translationMm) }]);
    return await this.state();
  }
  async duplicateBodies(ids, translationMm, revision) {
    const state = await this.assertRevision(revision);
    if (ids.length === 0 || new Set(ids).size !== ids.length) {
      throw new Error("Body IDs must be a nonempty unique list");
    }
    const current = new Map(state.bodies.map((body) => [body.id, body]));
    const missing = ids.filter((id) => !current.has(id));
    if (missing.length > 0) throw new Error(`Unknown current body IDs: ${missing.join(", ")}`);
    const invalid = ids.filter((id) => !["Solid", "Sheet"].includes(current.get(id).type));
    if (invalid.length > 0) throw new Error(`Body duplication requires current Solid or Sheet bodies: ${invalid.join(", ")}`);
    const translation = toMeters(translationMm);
    await this.runtime.mutate(nativeFunction`async function (CreateFactory, MoveFactory, RealizeFactory, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new this.commands.GroupSelectedCommand(this);
      command.remember = false;
      command.execute = async function () {
        try {
          const create = new CreateFactory(editor).resource(this);
          create.items = args.ids.map(find);
          const result = await create.commit();
          const created = Array.isArray(result) ? result : [result].filter(Boolean);
          if (created.length === 0 || !created.every(item => item?.constructor?.name === 'InstanceEmpty')) {
            throw new Error('Plasticity did not create native instances for the complete body selection');
          }
          if (args.translation.some(value => value !== 0)) {
            const move = new MoveFactory(editor).resource(this);
            move.empties = created;
            move.move.fromArray(args.translation);
            await move.commit();
          }
          const realize = new RealizeFactory(editor).resource(this);
          realize.empties = created;
          return await realize.commit();
        } catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["CreateInstanceFactory", "MoveItemAndEmptyFactory", "RealizeInstanceFactory"], [{ ids, translation }]);
    return await this.state();
  }
  async moveInstances(ids, deltaMm, revision) {
    const state = await this.assertRevision(revision);
    requireInstanceIds(state, ids);
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${findWritableInstanceEmpty}
      ${commandStart("MoveItemCommand")}
      factory.empties = args.ids.map(find);
      factory.move.fromArray(args.delta);
      ${commandEnd}
    }`, ["MoveItemAndEmptyFactory"], [{ ids, delta: toMeters(deltaMm) }]);
    return await this.state();
  }
  async rotateInstances(ids, pivotMm, axis, degrees, revision) {
    const state = await this.assertRevision(revision);
    requireInstanceIds(state, ids);
    await this.runtime.mutate(nativeFunction`async function (Factory, Vector, Quaternion, args) {
      ${findWritableInstanceEmpty}
      ${commandStart("RotateItemCommand")}
      factory.empties = args.ids.map(find);
      factory.pivot.fromArray(args.pivot);
      factory.rotation.copy(new Quaternion().setFromAxisAngle(new Vector(...args.axis).normalize(), args.radians));
      ${commandEnd}
    }`, ["RotateItemAndEmptyFactory", "Vector3", "Quaternion"], [{ ids, pivot: toMeters(pivotMm), axis, radians: degreesToRadians(degrees) }]);
    return await this.state();
  }
  async scaleInstances(ids, pivotMm, factors, revision) {
    const state = await this.assertRevision(revision);
    requireInstanceIds(state, ids);
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${findWritableInstanceEmpty}
      ${commandStart("ScaleItemCommand")}
      factory.empties = args.ids.map(find);
      factory.pivot.fromArray(args.pivot);
      factory.scale.fromArray(args.factors);
      ${commandEnd}
    }`, ["ProjectingScaleItemAndEmptyFactory"], [{ ids, pivot: toMeters(pivotMm), factors }]);
    return await this.state();
  }
  async realizeInstances(ids, revision) {
    const state = await this.assertRevision(revision);
    requireInstanceIds(state, ids);
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      const find = id => {
        const empty = nativeApi.db.lookupEmptyById(id);
        if (empty?.constructor?.name !== 'InstanceEmpty') throw new Error('Unknown native instance ID: ' + id);
        return empty;
      };
      ${commandStart("GroupSelectedCommand")}
      factory.empties = args.ids.map(find);
      ${commandEnd}
    }`, ["RealizeInstanceFactory"], [{ ids }]);
    return await this.state();
  }
  async deleteInstances(ids, revision) {
    const state = await this.assertRevision(revision);
    requireInstanceIds(state, ids);
    await this.runtime.mutate(nativeFunction`async function (args) {
      const find = id => {
        const empty = nativeApi.db.lookupEmptyById(id);
        if (empty?.constructor?.name !== 'InstanceEmpty') throw new Error('Unknown native instance ID: ' + id);
        return empty;
      };
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      this.selection.selected.removeAll();
      for (const empty of args.ids.map(find)) nativeApi.selection.addEmpty(empty);
      const command = new this.commands.DeleteCommand(this);
      command.remember = false;
      let failure;
      const execute = command.execute.bind(command);
      command.execute = async function () {
        try { return await execute(); }
        catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, [], [{ ids }]);
    return await this.state();
  }
  async listReferenceMeshes() {
    const state = await this.state();
    return {
      documentToken: state.documentToken,
      revision: state.revision,
      referenceMeshes: state.referenceMeshes ?? []
    };
  }
  async moveReferenceMeshes(ids, deltaMm, revision) {
    const state = await this.assertRevision(revision);
    requireReferenceMeshIds(state, ids);
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      const find = id => {
        const empty = nativeApi.db.lookupEmptyById(id);
        if (!nativeApi.isReferenceMesh(empty)) throw new Error('Unknown native reference mesh ID: ' + id);
        return empty;
      };
      ${commandStart("MoveItemCommand")}
      factory.empties = args.ids.map(find);
      factory.move.fromArray(args.delta);
      ${commandEnd}
    }`, ["MoveItemAndEmptyFactory"], [{ ids, delta: toMeters(deltaMm) }]);
    return await this.state();
  }
  async rotateReferenceMeshes(ids, pivotMm, axis, degrees, revision) {
    const state = await this.assertRevision(revision);
    requireReferenceMeshIds(state, ids);
    const unitAxis = normalize(axis, "Reference mesh rotation axis");
    await this.runtime.mutate(nativeFunction`async function (Factory, Vector, Quaternion, args) {
      const find = id => {
        const empty = nativeApi.db.lookupEmptyById(id);
        if (!nativeApi.isReferenceMesh(empty)) throw new Error('Unknown native reference mesh ID: ' + id);
        return empty;
      };
      ${commandStart("RotateItemCommand")}
      factory.empties = args.ids.map(find);
      factory.pivot.fromArray(args.pivot);
      factory.rotation.copy(new Quaternion().setFromAxisAngle(new Vector(...args.axis), args.radians));
      ${commandEnd}
    }`, ["RotateItemAndEmptyFactory", "Vector3", "Quaternion"], [{ ids, pivot: toMeters(pivotMm), axis: unitAxis, radians: degreesToRadians(degrees) }]);
    return await this.state();
  }
  async scaleReferenceMeshes(ids, pivotMm, factors, revision) {
    const state = await this.assertRevision(revision);
    requireReferenceMeshIds(state, ids);
    if (factors.some((factor) => !Number.isFinite(factor) || factor <= 0)) {
      throw new Error("Reference mesh scale factors must be positive finite values");
    }
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      const find = id => {
        const empty = nativeApi.db.lookupEmptyById(id);
        if (!nativeApi.isReferenceMesh(empty)) throw new Error('Unknown native reference mesh ID: ' + id);
        return empty;
      };
      ${commandStart("ScaleItemCommand")}
      factory.empties = args.ids.map(find);
      factory.pivot.fromArray(args.pivot);
      factory.scale.fromArray(args.factors);
      ${commandEnd}
    }`, ["ProjectingScaleItemAndEmptyFactory"], [{ ids, pivot: toMeters(pivotMm), factors }]);
    return await this.state();
  }
  async deleteReferenceMeshes(ids, revision) {
    const state = await this.assertRevision(revision);
    requireReferenceMeshIds(state, ids);
    await this.runtime.mutate(nativeFunction`async function (args) {
      const find = id => {
        const empty = nativeApi.db.lookupEmptyById(id);
        if (!nativeApi.isReferenceMesh(empty)) throw new Error('Unknown native reference mesh ID: ' + id);
        return empty;
      };
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      this.selection.selected.removeAll();
      for (const empty of args.ids.map(find)) nativeApi.selection.addEmpty(empty);
      const command = new this.commands.DeleteCommand(this);
      command.remember = false;
      let failure;
      const execute = command.execute.bind(command);
      command.execute = async function () {
        try { return await execute(); }
        catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, [], [{ ids }]);
    return await this.state();
  }
  async renameReferenceMesh(id, name, revision) {
    const state = await this.assertRevision(revision);
    requireReferenceMeshIds(state, [id]);
    await this.runtime.mutate(nativeFunction`async function (args) {
      const empty = nativeApi.db.lookupEmptyById(args.id);
      if (!nativeApi.isReferenceMesh(empty)) throw new Error('Unknown native reference mesh ID: ' + args.id);
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      this.selection.selected.removeAll();
      const editor = this;
      let failure;
      const command = new this.commands.GroupSelectedCommand(this);
      command.remember = false;
      command.execute = async function () {
        try { nativeApi.db.nodes.setName(nativeApi.db.nodes.item2key(empty), args.name); }
        catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, [], [{ id, name }]);
    return await this.state();
  }
  async listGroups() {
    const state = await this.state();
    return {
      documentToken: state.documentToken,
      revision: state.revision,
      activeGroupId: state.activeGroupId ?? 0,
      groups: state.groups ?? []
    };
  }
  async createGroup(bodyIds, instanceIds, referenceMeshIds, groupIds, name, revision) {
    const state = await this.assertRevision(revision);
    requireGroupSelection(state, bodyIds, instanceIds, referenceMeshIds, groupIds);
    await this.runtime.mutate(nativeFunction`async function (args) {
      ${findView}
      const findEmpty = id => {
        const empty = nativeApi.db.lookupEmptyById(id);
        if (empty?.constructor?.name !== 'InstanceEmpty') throw new Error('Unknown native instance ID: ' + id);
        return empty;
      };
      const findReferenceMesh = id => {
        const empty = nativeApi.db.lookupEmptyById(id);
        if (!nativeApi.isReferenceMesh(empty)) throw new Error('Unknown native reference mesh ID: ' + id);
        return empty;
      };
      const findGroup = id => {
        const group = nativeApi.db.groups.lookupById(id);
        if (!group || id === 0) throw new Error('Unknown or protected group ID: ' + id);
        return group;
      };
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      this.selection.selected.removeAll();
      for (const view of args.bodyIds.map(find)) this.selection.selected.add(view);
      for (const empty of args.instanceIds.map(findEmpty)) nativeApi.selection.addEmpty(empty);
      for (const empty of args.referenceMeshIds.map(findReferenceMesh)) nativeApi.selection.addEmpty(empty);
      for (const group of args.groupIds.map(findGroup)) nativeApi.selection.addGroup(group);
      const editor = this;
      let failure;
      const command = new this.commands.GroupSelectedCommand(this);
      command.remember = false;
      const execute = command.execute.bind(command);
      command.execute = async function () {
        try {
          const result = await execute();
          const selected = Array.from(editor.selection.selected.groups);
          if (selected.length !== 1) throw new Error('Plasticity did not create exactly one group');
          if (args.name) nativeApi.db.nodes.setName(nativeApi.db.nodes.item2key(selected[0]), args.name);
          return result;
        } catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, [], [{ bodyIds, instanceIds, referenceMeshIds, groupIds, name: name ?? null }]);
    return await this.state();
  }
  async moveToGroup(bodyIds, instanceIds, referenceMeshIds, groupIds, destinationGroupId, revision) {
    const state = await this.assertRevision(revision);
    requireGroupSelection(state, bodyIds, instanceIds, referenceMeshIds, groupIds);
    requireGroupIds(state, [destinationGroupId], true);
    for (const groupId of groupIds) {
      if (groupId === destinationGroupId || groupContains(state, groupId, destinationGroupId)) {
        throw new Error(`Moving group ${groupId} to ${destinationGroupId} would create a group cycle`);
      }
    }
    await this.runtime.mutate(nativeFunction`async function (Command, args) {
      ${findView}
      const findEmpty = id => {
        const empty = nativeApi.db.lookupEmptyById(id);
        if (empty?.constructor?.name !== 'InstanceEmpty') throw new Error('Unknown native instance ID: ' + id);
        return empty;
      };
      const findReferenceMesh = id => {
        const empty = nativeApi.db.lookupEmptyById(id);
        if (!nativeApi.isReferenceMesh(empty)) throw new Error('Unknown native reference mesh ID: ' + id);
        return empty;
      };
      const findGroup = id => {
        const group = nativeApi.db.groups.lookupById(id);
        if (!group) throw new Error('Unknown group ID: ' + id);
        return group;
      };
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(this, findGroup(args.destinationGroupId));
      command.remember = false;
      const execute = command.execute.bind(command);
      command.execute = async function () {
        try {
          editor.selection.selected.removeAll();
          for (const view of args.bodyIds.map(find)) editor.selection.selected.add(view);
          for (const empty of args.instanceIds.map(findEmpty)) nativeApi.selection.addEmpty(empty);
          for (const empty of args.referenceMeshIds.map(findReferenceMesh)) nativeApi.selection.addEmpty(empty);
          for (const group of args.groupIds.map(findGroup)) nativeApi.selection.addGroup(group);
          const result = await execute();
          nativeApi.completeGroupMove(args.referenceMeshIds.length);
          return result;
        }
        catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["MoveSelectionToGroupCommand"], [{ bodyIds, instanceIds, referenceMeshIds, groupIds, destinationGroupId }]);
    return await this.state();
  }
  async renameGroup(id, name, revision) {
    const state = await this.assertRevision(revision);
    requireGroupIds(state, [id], false);
    await this.runtime.mutate(nativeFunction`async function (args) {
      const group = nativeApi.db.groups.lookupById(args.id);
      if (!group || args.id === 0) throw new Error('Unknown or protected group ID: ' + args.id);
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      this.selection.selected.removeAll();
      const editor = this;
      let failure;
      const command = new this.commands.GroupSelectedCommand(this);
      command.remember = false;
      command.execute = async function () {
        try { nativeApi.db.nodes.setName(nativeApi.db.nodes.item2key(group), args.name); }
        catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, [], [{ id, name }]);
    return await this.state();
  }
  async activateGroup(id, revision) {
    const state = await this.assertRevision(revision);
    requireGroupIds(state, [id], true);
    await this.runtime.mutate(nativeFunction`async function (Command, args) {
      const group = nativeApi.db.groups.lookupById(args.id);
      if (!group) throw new Error('Unknown group ID: ' + args.id);
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      let failure;
      const command = new Command(this, group);
      command.remember = false;
      const execute = command.execute.bind(command);
      command.execute = async function () {
        try { return await execute(); }
        catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["ActivateGroupCommand"], [{ id }]);
    return await this.state();
  }
  async dissolveGroups(ids, revision) {
    const state = await this.assertRevision(revision);
    requireGroupIds(state, ids, false);
    await this.runtime.mutate(nativeFunction`async function (Command, args) {
      const find = id => {
        const group = nativeApi.db.groups.lookupById(id);
        if (!group || id === 0) throw new Error('Unknown or protected group ID: ' + id);
        return group;
      };
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      this.selection.selected.removeAll();
      for (const group of args.ids.map(find)) nativeApi.selection.addGroup(group);
      let failure;
      const command = new Command(this);
      command.remember = false;
      const execute = command.execute.bind(command);
      command.execute = async function () {
        try { return await execute(); }
        catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["DissolveGroupCommand"], [{ ids }]);
    return await this.state();
  }
  async setNodeVisibility(bodyIds, instanceIds, referenceMeshIds, groupIds, visible, revision) {
    return await this.setNodeFlag("visibility", bodyIds, instanceIds, referenceMeshIds, groupIds, visible, revision);
  }
  async setNodeLocked(bodyIds, instanceIds, referenceMeshIds, groupIds, locked, revision) {
    return await this.setNodeFlag("locked", bodyIds, instanceIds, referenceMeshIds, groupIds, locked, revision);
  }
  async setNodeFlag(flag, bodyIds, instanceIds, referenceMeshIds, groupIds, value, revision) {
    const state = await this.assertRevision(revision);
    requireGroupSelection(state, bodyIds, instanceIds, referenceMeshIds, groupIds, true);
    await this.runtime.mutate(nativeFunction`async function (args) {
      ${findView}
      const findEmpty = id => {
        const empty = nativeApi.db.lookupEmptyById(id);
        if (empty?.constructor?.name !== 'InstanceEmpty') throw new Error('Unknown native instance ID: ' + id);
        return empty;
      };
      const findReferenceMesh = id => {
        const empty = nativeApi.db.lookupEmptyById(id);
        if (!nativeApi.isReferenceMesh(empty)) throw new Error('Unknown native reference mesh ID: ' + id);
        return empty;
      };
      const findGroup = id => {
        const group = nativeApi.db.groups.lookupById(id);
        if (!group) throw new Error('Unknown group ID: ' + id);
        return group;
      };
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const items = [
        ...args.bodyIds.map(find),
        ...args.instanceIds.map(findEmpty),
        ...args.referenceMeshIds.map(findReferenceMesh),
        ...args.groupIds.map(findGroup),
      ];
      this.selection.selected.removeAll();
      const editor = this;
      let failure;
      const command = new this.commands.GroupSelectedCommand(this);
      command.remember = false;
      command.execute = async function () {
        try {
          // Like the outliner's ToggleVisibilityCommand, commit a database transaction: its pipeline
          // updates the node flags, the scene cache and the render list, and builds GPU meshes for
          // bodies that were hidden since load. Writing the node flags directly skips all of that.
          const transaction = nativeApi.db.makeTransaction();
          for (const item of items) {
            if (args.flag === 'visibility') {
              if (args.value) transaction.makeVisible(item);
              else transaction.makeInvisible(item);
            } else if (args.value) transaction.lock(item);
            else transaction.unlock(item);
          }
          await nativeApi.db.commit(transaction);
        } catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, [], [{ flag, bodyIds, instanceIds, referenceMeshIds, groupIds, value }]);
    return await this.state();
  }
  async inspectRectangularMember(request) {
    return await inspectRectangularMember(this.runtime, request, this.datumRegistry.sessionId);
  }
  async inspectPlanarSection(request) {
    return await inspectPlanarSection(this.runtime, request, this.datumRegistry.sessionId);
  }
  async inspectArbitrarySection(request) {
    return await inspectArbitrarySection(this.runtime, request, this.datumRegistry.sessionId);
  }
  async checkInterference(pairs, revision) {
    return await checkBodyInterference(this.runtime, pairs, revision, this.datumRegistry.sessionId);
  }
  async measureSolidProperties(ids, revision) {
    return await measureSolidProperties(this.runtime, ids, revision, this.datumRegistry.sessionId);
  }
  async measureFaceProperties(faces, revision) {
    return await measureFaceProperties(this.runtime, faces, revision, this.datumRegistry.sessionId);
  }
  async inspectSingleFastenerPlate(request) {
    return await inspectSingleFastenerPlate(this.runtime, request, this.datumRegistry.sessionId);
  }
  async inspectIntegralRectangularPlate(request) {
    return await inspectIntegralRectangularPlate(this.runtime, request, this.datumRegistry.sessionId);
  }
  async inspectFastenerGroup(request) {
    return await inspectFastenerGroupGeometry(this.runtime, request, this.datumRegistry.sessionId);
  }
  async inspectFastenerGroupLayout(request) {
    return await inspectFastenerGroupLayout(this.runtime, request, this.datumRegistry.sessionId);
  }
  constructionCapabilities() {
    return this.constructionGeometry.capabilities();
  }
  async defineDatumPoint(definition, revision) {
    const state = await this.syncConstructionState(revision);
    return this.datumRegistry.addPoint(definition, requireResolution(resolvePoint(state, definition)));
  }
  async defineDatumAxis(definition, revision) {
    const state = await this.syncConstructionState(revision);
    return this.datumRegistry.addAxis(definition, requireResolution(resolveAxis(state, definition, this.datumRegistry)));
  }
  async createConstructionPlane(definition, name, revision) {
    const state = await this.syncConstructionState(revision);
    const frame = requireResolution(resolvePlaneFrame(state, definition, this.datumRegistry));
    const created = await this.constructionGeometry.createPlane(frame, name, revision);
    this.syncRegistry(created.state);
    return this.datumRegistry.putPlane(created.plane, definition);
  }
  async listConstructionGeometry() {
    const state = await this.state();
    this.syncRegistry(state);
    const activePlane = state.construction.activePlaneId === null ? null : this.datumRegistry.listPlanes().find((plane) => plane.id === state.construction.activePlaneId) ?? null;
    return {
      points: this.datumRegistry.listPoints(),
      axes: this.datumRegistry.listAxes(),
      planes: this.datumRegistry.listPlanes(),
      activePlaneId: state.construction.activePlaneId,
      activePlane
    };
  }
  async setConstructionWorkplane(identity) {
    const state = await this.syncConstructionState(identity.revision);
    const plane = this.datumRegistry.requireCurrentPlane(identity, state.documentToken, state.revision);
    const after = await this.constructionGeometry.setWorkplane(plane);
    this.syncRegistry(after);
    return after;
  }
  async removeConstructionPlane(identity) {
    const state = await this.syncConstructionState(identity.revision);
    const plane = this.datumRegistry.requireCurrentPlane(identity, state.documentToken, state.revision);
    if (plane.source === "standard") throw new Error("Standard construction planes cannot be removed");
    const after = await this.constructionGeometry.removePlane(plane.nativeId, state.revision);
    this.datumRegistry.deletePlane(plane.id);
    this.syncRegistry(after);
    return after;
  }
  async refreshDatum(identity) {
    const state = await this.state();
    this.syncRegistry(state);
    const prior = this.datumRegistry.get(identity.id);
    assertRefreshIdentity(prior, identity, this.datumRegistry.sessionId, state.documentToken);
    if (prior.kind === "datum-point") {
      return this.datumRegistry.refreshPoint(prior.id, requireResolution(resolvePoint(state, prior.definition)));
    }
    if (prior.kind === "datum-axis") {
      return this.datumRegistry.refreshAxis(prior.id, requireResolution(resolveAxis(state, prior.definition, this.datumRegistry, true)));
    }
    throw new Error("Construction planes are synchronized from Plasticity and cannot be refreshed as datums");
  }
  async syncConstructionState(expectedRevision) {
    const state = await this.state();
    if (expectedRevision !== void 0 && state.revision !== expectedRevision) {
      throw new Error(`Stale reference: expected revision ${expectedRevision}, current revision is ${state.revision}`);
    }
    this.syncRegistry(state);
    return state;
  }
  syncRegistry(state) {
    this.datumRegistry.sync(state);
    this.datumRegistry.syncPlanes(state.construction.planes);
  }
  async resolveCurrentPlane(identity, revision) {
    const state = await this.syncConstructionState(revision ?? identity.revision);
    return this.datumRegistry.requireCurrentPlane(identity, state.documentToken, state.revision);
  }
  async selection() {
    const state = await this.state();
    const selected = await this.runtime.read(nativeFunction`function () {
      const selection = this.selection.selected;
      const stableId = view => {
        const versionId = view?.parentItem?.versionId ?? view?.versionId;
        return versionId === undefined ? null : (nativeApi.db.lookupStableId(versionId) ?? null);
      };
      return {
        bodyIds: Array.from(selection.items ?? []).map(stableId).filter(Number.isInteger),
        curveIds: Array.from(selection.curveIds ?? []).map(Number).filter(Number.isInteger),
        instanceIds: Array.from(selection.empties ?? [])
          .filter(empty => empty?.constructor?.name === 'InstanceEmpty')
          .map(empty => Number(empty.versionId))
          .filter(Number.isInteger),
        referenceMeshIds: Array.from(selection.empties ?? [])
          .filter(empty => nativeApi.isReferenceMesh(empty))
          .map(empty => Number(empty.versionId))
          .filter(Number.isInteger),
        groupIds: Array.from(selection.groups ?? [])
          .map(group => Number(group.versionId))
          .filter(Number.isInteger),
        faces: Array.from(selection.faces ?? []).map(face => ({ bodyId: stableId(face), faceId: String(face.versionId) })),
        edges: Array.from(selection.edges ?? []).map(edge => ({ bodyId: stableId(edge), edgeId: String(edge.versionId) })),
        regionIds: Array.from(selection.regionIds ?? []).map(String),
        curveControlPoints: [
          ...Array.from(selection.curveVertices ?? []).map(vertex => ({ bodyId: stableId(vertex), kind: 'vertex', pointId: Number(vertex.id) })),
          ...Array.from(selection.curveCVs ?? []).map(controlPoint => ({ bodyId: stableId(controlPoint), kind: 'control-point', pointId: Number(controlPoint.id) })),
        ].filter(reference => Number.isInteger(reference.bodyId) && Number.isInteger(reference.pointId)),
      };
    }`);
    return { documentToken: state.documentToken, revision: state.revision, ...selected };
  }
  async listRegions() {
    const state = await this.state();
    return { documentToken: state.documentToken, revision: state.revision, regions: state.regions };
  }
  async listCurveFragments() {
    const before = await this.state();
    const fragments = await this.runtime.read(nativeFunction`function () {
      const mm = value => value * 1000;
      const vector = value => [mm(value.x), mm(value.y), mm(value.z)];
      const result = [];
      for (const info of this.fragments.read.modelId2info.values()) {
        const bodyId = nativeApi.db.lookupStableId(info.ancestorViewId);
        const fragmentItem = nativeApi.geo.geometryModel.get(info.fragmentViewId);
        if (!Number.isInteger(bodyId) || !fragmentItem) continue;
        for (const segment of Array.from(fragmentItem.view?.segments ?? [])) {
          const edge = nativeApi.db.lookupTopologyItem(segment);
          const start = edge.GetPointAndTangent(0);
          const midpoint = edge.GetPointAndTangent(0.5);
          const end = edge.GetPointAndTangent(1);
          result.push({
            id: String(segment.versionId),
            bodyId,
            ancestorVersionId: info.ancestorViewId,
            fragmentViewId: info.fragmentViewId,
            entityId: Number(segment.entityId),
            measurementSource: 'native-brep',
            startMm: vector(start.position),
            midpointMm: vector(midpoint.position),
            endMm: vector(end.position),
            lengthMm: mm(edge.FindLength().length),
          });
        }
      }
      return result.sort((left, right) => left.id.localeCompare(right.id));
    }`);
    const after = await this.state();
    if (after.documentToken !== before.documentToken || after.revision !== before.revision) {
      throw new Error("Plasticity document changed while curve fragments were being listed");
    }
    return { documentToken: after.documentToken, revision: after.revision, fragments };
  }
  async listCurveEndpoints() {
    const before = await this.state();
    const endpoints = await this.runtime.read(nativeFunction`function () {
      const mm = value => value * 1000;
      const vector = value => [mm(value.x), mm(value.y), mm(value.z)];
      const result = [];
      for (const [versionId, item] of nativeApi.geo.geometryModel) {
        if (item.view?.constructor?.name !== 'Wire') continue;
        const bodyId = nativeApi.db.lookupStableId(versionId);
        if (!Number.isInteger(bodyId)) continue;
        for (const vertex of Array.from(item.view.vertices ?? [])) {
          const model = nativeApi.db.lookupTopologyItem(vertex);
          if (!model.IsSpur()) continue;
          result.push({
            id: String(vertex.versionId),
            bodyId,
            bodyVersionId: versionId,
            entityId: Number(vertex.entityId),
            measurementSource: 'native-brep',
            positionMm: vector(model.GetPoint()),
          });
        }
      }
      return result.sort((left, right) => left.id.localeCompare(right.id));
    }`);
    const after = await this.state();
    if (after.documentToken !== before.documentToken || after.revision !== before.revision) {
      throw new Error("Plasticity document changed while curve endpoints were being listed");
    }
    return { documentToken: after.documentToken, revision: after.revision, endpoints };
  }
  async listCurveVertices() {
    const before = await this.state();
    const vertices = await this.runtime.readNative(nativeFunction`function () {
      const mm = value => value * 1000;
      const vector = value => [mm(value.x), mm(value.y), mm(value.z)];
      const result = [];
      for (const [versionId, item] of nativeApi.geo.geometryModel) {
        if (item.view?.constructor?.name !== 'Wire') continue;
        const bodyId = nativeApi.db.lookupStableId(versionId);
        if (!Number.isInteger(bodyId)) continue;
        const bodyEdges = item.model?.GetEdges?.();
        for (const view of Array.from(item.view.vertices ?? [])) {
          const vertex = nativeApi.db.lookupTopologyItem(view);
          const vertexId = Number(vertex.Id());
          if (!Number.isInteger(vertexId)) continue;
          const adjacentEdgeEntityIds = [];
          for (let index = 0; index < (bodyEdges?.Size?.() ?? 0); index += 1) {
            const edge = bodyEdges.Get(index);
            const ends = edge.GetVertices();
            if (ends.left?.Id?.() !== vertexId && ends.right?.Id?.() !== vertexId) continue;
            const edgeId = Number(edge.Id());
            if (Number.isInteger(edgeId)) adjacentEdgeEntityIds.push(edgeId);
          }
          adjacentEdgeEntityIds.sort((left, right) => left - right);
          result.push({
            id: bodyId + ':' + vertexId,
            bodyId,
            bodyVersionId: Number(versionId),
            vertexId,
            viewVersionId: String(view.versionId),
            measurementSource: 'native-brep',
            positionMm: vector(vertex.GetPoint()),
            endpoint: Boolean(vertex.IsSpur()),
            adjacentEdgeEntityIds,
          });
        }
      }
      return result.sort((left, right) => left.bodyId - right.bodyId || left.vertexId - right.vertexId);
    }`, [], []);
    const after = await this.state();
    if (after.documentToken !== before.documentToken || after.revision !== before.revision) {
      throw new Error("Plasticity document changed while curve vertices were being listed");
    }
    return { documentToken: after.documentToken, revision: after.revision, vertices };
  }
  async listCurveDirections() {
    const before = await this.state();
    const curves = await this.runtime.readNative(nativeFunction`function () {
      const mm = value => value * 1000;
      const vector = value => [mm(value.x), mm(value.y), mm(value.z)];
      const direction = value => {
        const length = Math.hypot(value.x, value.y, value.z);
        if (!(length > 0)) throw new Error('Native curve tangent is zero');
        return [value.x / length, value.y / length, value.z / length];
      };
      const result = [];
      for (const [versionId, item] of nativeApi.geo.geometryModel) {
        if (item.view?.constructor?.name !== 'Wire') continue;
        const id = nativeApi.db.lookupStableId(versionId);
        if (!Number.isInteger(id)) continue;
        const edges = item.model?.GetEdges?.();
        const segments = [];
        for (let index = 0; index < (edges?.Size?.() ?? 0); index += 1) {
          const edge = edges.Get(index);
          const start = edge.GetPointAndTangent(0);
          const end = edge.GetPointAndTangent(1);
          const midpoint = edge.GetPointAndTangent(0.5);
          const nativeCurve = edge.GetCurve();
          const curve = nativeCurve?.curve ?? nativeCurve;
          let circleGeometry = null;
          if (edge.IsCircle()) {
            const info = curve?.GetInfo?.();
            const basis = info?.basis;
            if (basis?.Location && basis?.Axis && basis?.Ref && Number.isFinite(info?.radius) && info.radius > 0) {
              circleGeometry = {
                centerMm: vector(basis.Location),
                radiusMm: mm(info.radius),
                normal: direction(basis.Axis),
                reference: direction(basis.Ref),
                startMm: vector(start.position),
                midpointMm: vector(midpoint.position),
                endMm: vector(end.position),
              };
            }
          }
          segments.push({
            entityId: Number(edge.Id()),
            curveType: curve?.constructor?.name ?? 'Unknown',
            startMm: vector(start.position),
            endMm: vector(end.position),
            startTangent: direction(start.tangent),
            endTangent: direction(end.tangent),
            lengthMm: mm(edge.FindLength().length),
            ...(circleGeometry === null ? {} : { circleGeometry }),
          });
        }
        let closed = true;
        for (const vertex of Array.from(item.view.vertices ?? [])) {
          if (nativeApi.db.lookupTopologyItem(vertex).IsSpur()) { closed = false; break; }
        }
        result.push({ id, versionId, measurementSource: 'native-brep', closed, segments });
      }
      return result.sort((left, right) => left.id - right.id);
    }`, [], []);
    const after = await this.state();
    if (after.documentToken !== before.documentToken || after.revision !== before.revision) {
      throw new Error("Plasticity document changed while curve directions were being listed");
    }
    return { documentToken: after.documentToken, revision: after.revision, curves };
  }
  async evaluateCurveSegments(samples, revision) {
    const before = await this.assertRevision(revision);
    if (samples.length === 0) throw new Error("At least one curve segment sample is required");
    const keys = samples.map((sample) => `${sample.bodyId}:${sample.segmentEntityId}:${sample.normalizedParameter}`);
    if (new Set(keys).size !== keys.length) throw new Error("Curve segment samples must be unique");
    for (const sample of samples) {
      if (before.bodies.find((body) => body.id === sample.bodyId)?.type !== "Wire") {
        throw new Error(`Curve segment evaluation requires a current Wire body: ${sample.bodyId}`);
      }
      if (!Number.isInteger(sample.segmentEntityId) || sample.segmentEntityId <= 0) {
        throw new Error("Curve segment entity ID must be a positive integer");
      }
      if (!Number.isFinite(sample.normalizedParameter) || sample.normalizedParameter < 0 || sample.normalizedParameter > 1) {
        throw new Error("Curve segment normalized parameter must be from 0 to 1");
      }
    }
    const evaluated = await this.runtime.readNative(nativeFunction`function (args) {
      const mm = value => value * 1000;
      const vector = value => [mm(value.x), mm(value.y), mm(value.z)];
      const direction = value => {
        const length = Math.hypot(value.x, value.y, value.z);
        if (!(length > 0)) throw new Error('Native curve tangent is zero');
        return [value.x / length, value.y / length, value.z / length];
      };
      const result = [];
      for (const reference of args.samples) {
        let found;
        for (const [versionId, item] of nativeApi.geo.geometryModel) {
          if (nativeApi.db.lookupStableId(versionId) === reference.bodyId) { found = [versionId, item]; break; }
        }
        if (!found || found[1].view?.constructor?.name !== 'Wire') throw new Error('Curve segment source is no longer a Wire: ' + reference.bodyId);
        const [versionId, item] = found;
        let edge;
        for (const candidate of Array.from(item.view.segments ?? [])) {
          const model = nativeApi.db.lookupTopologyItem(candidate);
          if (Number(model?.Id?.()) === reference.segmentEntityId) { edge = model; break; }
        }
        if (!edge) throw new Error('Stale or unknown curve segment: ' + reference.bodyId + ':' + reference.segmentEntityId);
        const evaluated = edge.GetPointAndTangent(reference.normalizedParameter);
        const wrapped = edge.GetCurve();
        const curve = wrapped?.curve ?? wrapped;
        result.push({
          reference,
          bodyVersionId: Number(versionId),
          curveType: String(curve?.constructor?.name ?? 'Unknown'),
          measurementSource: 'native-brep',
          positionMm: vector(evaluated.position),
          tangent: direction(evaluated.tangent),
        });
      }
      return result;
    }`, [], [{ samples }]);
    const after = await this.state();
    if (after.documentToken !== before.documentToken || after.revision !== before.revision) {
      throw new Error("Plasticity document changed while curve segments were being evaluated");
    }
    return { documentToken: after.documentToken, revision: after.revision, samples: evaluated };
  }
  async inspectCurveStructure(ids, revision) {
    const before = await this.assertRevision(revision);
    if (ids.length === 0) throw new Error("At least one Wire ID is required");
    if (new Set(ids).size !== ids.length) throw new Error("Wire IDs must be unique");
    const selected = ids.map((id) => before.bodies.find((body) => body.id === id));
    const invalid = ids.filter((_id, index) => selected[index]?.type !== "Wire");
    if (invalid.length > 0) throw new Error(`Curve structure requires current Wire bodies: ${invalid.join(", ")}`);
    const curves = await this.runtime.readNative(nativeFunction`function (args) {
      const countActiveCurveSpans = (${countActiveCurveSpans.toString()});
      const mm = value => value * 1000;
      const result = [];
      for (const wantedId of args.ids) {
        let found;
        for (const [versionId, item] of nativeApi.geo.geometryModel) {
          if (nativeApi.db.lookupStableId(versionId) === wantedId) { found = [versionId, item]; break; }
        }
        if (!found) throw new Error('Unknown current Wire ID: ' + wantedId);
        const [versionId, item] = found;
        if (item.view?.constructor?.name !== 'Wire') throw new Error('Curve structure requires a Wire: ' + wantedId);
        const edges = item.model?.GetEdges?.();
        const segments = [];
        for (let index = 0; index < (edges?.Size?.() ?? 0); index += 1) {
          const edge = edges.Get(index);
          const wrapped = edge.GetCurve();
          const nativeCurve = wrapped?.curve ?? wrapped;
          let info;
          try { info = nativeCurve?.GetInfo?.(); } catch {}
          const curveType = String(nativeCurve?.constructor?.name ?? 'Unknown');
          let circle = null;
          if (curveType === 'Circle' && info?.basis && Number.isFinite(info.radius) && info.radius > 0) {
            const axis = info.basis.Axis;
            const location = info.basis.Location;
            if ([axis?.x, axis?.y, axis?.z, location?.x, location?.y, location?.z].every(Number.isFinite)) {
              const axisLength = Math.hypot(axis.x, axis.y, axis.z);
              if (axisLength > 0) circle = {
                centerMm: [mm(location.x), mm(location.y), mm(location.z)],
                radiusMm: mm(info.radius),
                normal: [axis.x / axisLength, axis.y / axisLength, axis.z / axisLength],
              };
            }
          }
          let knots = null;
          let activeSpanCount = null;
          if (Number.isInteger(info?.numDistinctKnots) && info.numDistinctKnots > 0 && info?.knotVals && info?.knotMults) {
            const values = [];
            for (let knotIndex = 0; knotIndex < info.numDistinctKnots; knotIndex += 1) {
              const nativeParameter = Number(info.knotVals[knotIndex]);
              const multiplicity = Number(info.knotMults[knotIndex]);
              const normalizedParameter = Number(edge.Normalize(nativeParameter));
              if (!Number.isFinite(normalizedParameter) || !Number.isInteger(multiplicity)) { values.length = 0; break; }
              values.push({
                normalizedParameter,
                multiplicity,
                withinSegment: normalizedParameter >= -1e-12 && normalizedParameter <= 1 + 1e-12,
              });
            }
            if (values.length === info.numDistinctKnots) {
              knots = values;
              activeSpanCount = countActiveCurveSpans(values.filter(value => value.withinSegment).map(value => value.normalizedParameter));
            }
          }
          segments.push({
            entityId: Number(edge.Id()),
            curveType,
            lengthMm: mm(edge.FindLength().length),
            degree: Number.isInteger(info?.degree) ? Number(info.degree) : null,
            controlPointCount: Number.isInteger(info?.numVerts) ? Number(info.numVerts) : null,
            spanCount: Number.isInteger(info?.numSpans) ? Number(info.numSpans) : null,
            activeSpanCount,
            distinctKnotCount: Number.isInteger(info?.numDistinctKnots) ? Number(info.numDistinctKnots) : null,
            knots,
            rational: typeof info?.isRational === 'boolean' ? info.isRational : null,
            periodic: typeof info?.isPeriodic === 'boolean' ? info.isPeriodic : null,
            circle,
          });
        }
        result.push({ id: wantedId, versionId: Number(versionId), measurementSource: 'native-brep', segments });
      }
      return result;
    }`, [], [{ ids }]);
    const after = await this.state();
    if (after.documentToken !== before.documentToken || after.revision !== before.revision) {
      throw new Error("Plasticity document changed while curve structure was being inspected");
    }
    return { documentToken: after.documentToken, revision: after.revision, curves };
  }
  async inspectSurfaceStructure(faces, revision) {
    const before = await this.assertRevision(revision);
    requireTopologySelection(before, faces, "face");
    const invalidBodies = [...new Set(faces.map((reference) => reference.bodyId))].filter((bodyId) => {
      const type = before.bodies.find((body) => body.id === bodyId)?.type;
      return type !== "Solid" && type !== "Sheet";
    });
    if (invalidBodies.length > 0) throw new Error(`Surface structure requires current Solid or Sheet bodies: ${invalidBodies.join(", ")}`);
    const surfaces = await this.runtime.readNative(nativeFunction`function (args) {
      const finiteBounds = value => value && ['uMin', 'uMax', 'vMin', 'vMax'].every(key => Number.isFinite(value[key]))
        ? { uMin: Number(value.uMin), uMax: Number(value.uMax), vMin: Number(value.vMin), vMax: Number(value.vMax) }
        : null;
      const result = [];
      for (const reference of args.faces) {
        let found;
        for (const [versionId, item] of nativeApi.geo.geometryModel) {
          if (nativeApi.db.lookupStableId(versionId) === reference.bodyId) { found = [versionId, item]; break; }
        }
        if (!found) throw new Error('Unknown current surface body ID: ' + reference.bodyId);
        const [versionId, item] = found;
        const faceViews = item.view?.high?.faces;
        const viewIndex = faceViews?.versionIds?.indexOf(reference.faceId) ?? -1;
        if (viewIndex < 0) throw new Error('Unknown current surface face: ' + reference.bodyId + ':' + reference.faceId);
        const faceView = faceViews.get(viewIndex);
        const nativeFaces = item.model?.GetFaces?.();
        let face;
        for (let index = 0; index < (nativeFaces?.Size?.() ?? 0); index += 1) {
          const candidate = nativeFaces.Get(index);
          if (candidate.Id() === faceView.entityId) { face = candidate; break; }
        }
        if (!face) throw new Error('Native surface face is unavailable: ' + reference.bodyId + ':' + reference.faceId);
        const carrier = face.GetSurface();
        const surface = carrier?.surface;
        if (!surface) throw new Error('Native carrier surface is unavailable: ' + reference.bodyId + ':' + reference.faceId);
        const faceBounds = finiteBounds(carrier);
        if (!faceBounds) throw new Error('Native face parameter bounds are unavailable: ' + reference.bodyId + ':' + reference.faceId);
        let info;
        try { info = surface.GetInfo(); } catch {}
        let naturalBounds;
        let naturalParameterBoundsSource = null;
        if (typeof surface.GetUVBox === 'function') {
          try { naturalBounds = finiteBounds(surface.GetUVBox()); } catch { naturalBounds = null; }
          if (naturalBounds) naturalParameterBoundsSource = 'surface';
        } else if (face.IsUntrimmed()) {
          // 26.2 removed GetUVBox. An untrimmed face covers the carrier's full
          // native parameter domain; trimmed faces must still report unknown.
          naturalBounds = { ...faceBounds };
          naturalParameterBoundsSource = 'untrimmed-face';
        } else naturalBounds = null;
        const bSpline = surface.constructor?.name === 'BSurf' &&
          ['uDegree', 'vDegree', 'uSpans', 'vSpans', 'uVertices', 'vVertices'].every(key => Number.isInteger(info?.[key]))
          ? {
              uDegree: Number(info.uDegree), vDegree: Number(info.vDegree),
              uSpanCount: Number(info.uSpans), vSpanCount: Number(info.vSpans),
              uControlPointCount: Number(info.uVertices), vControlPointCount: Number(info.vVertices),
              rational: Boolean(info.isRational),
            }
          : null;
        result.push({
          bodyId: reference.bodyId,
          faceId: reference.faceId,
          bodyVersionId: Number(versionId),
          measurementSource: 'native-brep',
          surfaceType: String(surface.constructor?.name ?? 'Unknown'),
          trimmed: !face.IsUntrimmed(),
          faceParameterBounds: faceBounds,
          naturalParameterBounds: naturalBounds,
          naturalParameterBoundsSource,
          bSpline,
        });
      }
      return result;
    }`, [], [{ faces }]);
    const after = await this.state();
    if (after.documentToken !== before.documentToken || after.revision !== before.revision) {
      throw new Error("Plasticity document changed while surface structure was being inspected");
    }
    return { documentToken: after.documentToken, revision: after.revision, surfaces };
  }
  async inspectCurvePlanarity(ids, revision) {
    const before = await this.assertRevision(revision);
    if (ids.length === 0) throw new Error("At least one Wire ID is required");
    if (new Set(ids).size !== ids.length) throw new Error("Wire IDs must be unique");
    const invalid = ids.filter((id) => before.bodies.find((body) => body.id === id)?.type !== "Wire");
    if (invalid.length > 0) throw new Error(`Curve planarity requires current Wire bodies: ${invalid.join(", ")}`);
    const curves = await this.runtime.readNative(nativeFunction`function (args) {
      const mm = value => value * 1000;
      const vector = value => [mm(value.x), mm(value.y), mm(value.z)];
      const direction = value => [value.x, value.y, value.z];
      const result = [];
      for (const wantedId of args.ids) {
        let found;
        for (const [versionId, item] of nativeApi.geo.geometryModel) {
          if (nativeApi.db.lookupStableId(versionId) === wantedId) { found = [versionId, item]; break; }
        }
        if (!found) throw new Error('Unknown current Wire ID: ' + wantedId);
        const [versionId, item] = found;
        if (item.view?.constructor?.name !== 'Wire') throw new Error('Curve planarity requires a Wire: ' + wantedId);
        const basis = item.model?.FindPlanarBasis?.();
        result.push({
          id: wantedId,
          versionId: Number(versionId),
          measurementSource: 'native-brep',
          planar: Boolean(basis),
          plane: basis ? { originMm: vector(basis.Location), normal: direction(basis.Axis) } : null,
        });
      }
      return result;
    }`, [], [{ ids }]);
    const after = await this.state();
    if (after.documentToken !== before.documentToken || after.revision !== before.revision) {
      throw new Error("Plasticity document changed while curve planarity was being inspected");
    }
    return { documentToken: after.documentToken, revision: after.revision, curves };
  }
  async listCurveControlPoints(ids, revision) {
    const before = await this.assertRevision(revision);
    if (ids.length === 0) throw new Error("At least one Wire ID is required");
    if (new Set(ids).size !== ids.length) throw new Error("Wire IDs must be unique");
    const invalid = ids.filter((id) => before.bodies.find((body) => body.id === id)?.type !== "Wire");
    if (invalid.length > 0) throw new Error(`Curve control points require current Wire bodies: ${invalid.join(", ")}`);
    const curves = await this.runtime.readNative(nativeFunction`function (SlideFactory, args) {
      const mm = value => value * 1000;
      const position = value => [mm(value.x), mm(value.y), mm(value.z)];
      const direction = value => [value.x, value.y, value.z];
      const slideDirections = (view, kind) => {
        try {
          const factory = new SlideFactory(this);
          nativeApi.setCurveControlPoints(factory, kind === 'vertex' ? [view] : [], kind === 'vertex' ? [] : [view]);
          const orientation = nativeApi.slideDirections(factory);
          const positiveU = direction(orientation.posU);
          const negativeU = direction(orientation.negU);
          if (![...positiveU, ...negativeU].every(Number.isFinite)) return null;
          if (Math.hypot(...positiveU) < 1e-12 || Math.hypot(...negativeU) < 1e-12) return null;
          return { positiveU, negativeU };
        } catch { return null; }
      };
      const result = [];
      let totalApproximationPoints = 0;
      for (const wantedId of args.ids) {
        let found;
        for (const [versionId, item] of nativeApi.geo.geometryModel) {
          if (nativeApi.db.lookupStableId(versionId) === wantedId) { found = [versionId, item]; break; }
        }
        if (!found) throw new Error('Unknown current Wire ID: ' + wantedId);
        const [versionId, item] = found;
        if (item.view?.constructor?.name !== 'Wire') throw new Error('Curve control points require a Wire: ' + wantedId);
        const boundaryVertices = Array.from(item.view.vertices ?? []).map(vertex => ({
          reference: { bodyId: wantedId, kind: 'vertex', pointId: Number(vertex.id) },
          versionId: String(vertex.versionId),
          positionMm: position(vertex.position),
          slideDirections: slideDirections(vertex, 'vertex'),
        }));
        const interiorControlPoints = Array.from(item.view.cvs ?? []).map(controlPoint => ({
          reference: { bodyId: wantedId, kind: 'control-point', pointId: Number(controlPoint.id) },
          versionId: String(controlPoint.versionId),
          positionMm: position(controlPoint.position),
          slideDirections: slideDirections(controlPoint, 'control-point'),
        }));
        result.push({
          id: wantedId,
          versionId: Number(versionId),
          positionSource: 'native-control-handle',
          boundaryVertices,
          interiorControlPoints,
        });
      }
      return result;
    }`, ["MultiSlideControlPointFactory"], [{ ids }]);
    const after = await this.state();
    if (after.documentToken !== before.documentToken || after.revision !== before.revision) {
      throw new Error("Plasticity document changed while curve control points were being listed");
    }
    return { documentToken: after.documentToken, revision: after.revision, curves };
  }
  async listCurveIntersections() {
    const before = await this.state();
    const intersections = await this.runtime.read(nativeFunction`function () {
      const mm = value => value * 1000;
      const result = new Map();
      for (const cross of this.crosses.crosses) {
        const sides = [cross.on1, cross.on2].map(on => {
          const versionId = Number(on.versionId);
          const item = nativeApi.geo.geometryModel.get(versionId);
          const bodyId = nativeApi.db.lookupStableId(versionId);
          if (!item || item.view?.constructor?.name !== 'Wire' || !Number.isInteger(bodyId)) return null;
          return { bodyId, versionId, edgeEntityId: Number(on.edgeId), parameter: Number(on.t) };
        });
        if (sides.some(side => side === null)) continue;
        sides.sort((left, right) => left.versionId - right.versionId || left.edgeEntityId - right.edgeEntityId || left.parameter - right.parameter);
        const [first, second] = sides;
        const id = first.versionId + ':' + first.edgeEntityId + '@' + first.parameter + '|' + second.versionId + ':' + second.edgeEntityId + '@' + second.parameter;
        result.set(id, {
          id,
          bodyIds: [first.bodyId, second.bodyId],
          bodyVersionIds: [first.versionId, second.versionId],
          edgeEntityIds: [first.edgeEntityId, second.edgeEntityId],
          measurementSource: 'native-brep',
          positionMm: [mm(cross.position.x), mm(cross.position.y), mm(cross.position.z)],
        });
      }
      return Array.from(result.values()).sort((left, right) => left.id.localeCompare(right.id));
    }`);
    const after = await this.state();
    if (after.documentToken !== before.documentToken || after.revision !== before.revision) {
      throw new Error("Plasticity document changed while curve intersections were being listed");
    }
    return { documentToken: after.documentToken, revision: after.revision, intersections };
  }
  async selectBodies(ids, revision) {
    return await this.selectNodes(ids, [], [], [], revision);
  }
  async selectCurves(ids, revision) {
    const state = await this.assertRevision(revision);
    requireWireBodyIds(state, ids);
    await this.runtime.read(nativeFunction`function (args) {
      ${findView}
      this.selection.selected.removeAll();
      for (const id of args.ids) nativeApi.selection.addCurve(find(id));
    }`, [{ ids }]);
    return await this.selection();
  }
  async selectReferenceMeshes(ids, revision) {
    const state = await this.assertRevision(revision);
    requireReferenceMeshIds(state, ids);
    await this.runtime.read(nativeFunction`function (args) {
      const find = id => {
        const empty = nativeApi.db.lookupEmptyById(id);
        if (!nativeApi.isReferenceMesh(empty)) throw new Error('Unknown native reference mesh ID: ' + id);
        return empty;
      };
      this.selection.selected.removeAll();
      for (const empty of args.ids.map(find)) nativeApi.selection.addEmpty(empty);
    }`, [{ ids }]);
    return await this.selection();
  }
  async selectNodes(bodyIds, instanceIds, referenceMeshIds, groupIds, revision) {
    const state = await this.assertRevision(revision);
    requireGroupSelection(state, bodyIds, instanceIds, referenceMeshIds, groupIds, true);
    await this.runtime.read(nativeFunction`function (args) {
      ${findView}
      const findEmpty = id => {
        const empty = nativeApi.db.lookupEmptyById(id);
        if (empty?.constructor?.name !== 'InstanceEmpty') throw new Error('Unknown native instance ID: ' + id);
        return empty;
      };
      const findReferenceMesh = id => {
        const empty = nativeApi.db.lookupEmptyById(id);
        if (!nativeApi.isReferenceMesh(empty)) throw new Error('Unknown native reference mesh ID: ' + id);
        return empty;
      };
      const findGroup = id => {
        const group = nativeApi.db.groups.lookupById(id);
        if (!group) throw new Error('Unknown group ID: ' + id);
        return group;
      };
      this.selection.selected.removeAll();
      for (const view of args.bodyIds.map(find)) this.selection.selected.add(view);
      for (const empty of args.instanceIds.map(findEmpty)) nativeApi.selection.addEmpty(empty);
      for (const empty of args.referenceMeshIds.map(findReferenceMesh)) nativeApi.selection.addEmpty(empty);
      for (const group of args.groupIds.map(findGroup)) nativeApi.selection.addGroup(group);
    }`, [{ bodyIds, instanceIds, referenceMeshIds, groupIds }]);
    return await this.selection();
  }
  async selectFaces(references, revision) {
    const state = await this.assertRevision(revision);
    requireTopologySelection(state, references, "face");
    await this.runtime.read(nativeFunction`function (args) {
      ${findView}
      this.selection.selected.removeAll();
      for (const reference of args.references) {
        const view = find(reference.bodyId);
        const index = view.high.faces.versionIds.indexOf(reference.faceId);
        if (index < 0) throw new Error('Unknown current face ID: ' + reference.faceId);
        nativeApi.selection.addFace(view.high.faces.get(index));
      }
    }`, [{ references }]);
    return await this.selection();
  }
  async selectEdges(references, revision) {
    const state = await this.assertRevision(revision);
    requireTopologySelection(state, references, "edge");
    await this.runtime.read(nativeFunction`function (args) {
      ${findView}
      this.selection.selected.removeAll();
      for (const reference of args.references) {
        const view = find(reference.bodyId);
        const index = view.high.edges.versionIds.indexOf(reference.edgeId);
        if (index < 0) throw new Error('Unknown current edge ID: ' + reference.edgeId);
        nativeApi.selection.addEdge(view.high.edges.get(index));
      }
    }`, [{ references }]);
    return await this.selection();
  }
  async selectCurveControlPoints(references, revision) {
    await this.assertCurveControlPointReferences(references, revision);
    await this.runtime.read(nativeFunction`function (args) {
      ${findCurveControlPoints}
      this.selection.selected.removeAll();
      for (const vertex of vertices) nativeApi.selection.addVertex(vertex);
      for (const controlPoint of cvs) nativeApi.selection.addCurveCV(controlPoint);
    }`, [{ points: references }]);
    return await this.selection();
  }
  async alignPlanarFaces(ids, sourceReference, targetReference, relation, gapMm, revision) {
    const state = await this.assertRevision(revision);
    if (ids.length === 0) throw new Error("At least one moving body ID is required");
    if (new Set(ids).size !== ids.length) throw new Error("Moving body IDs must be unique");
    const currentBodyIds = new Set(state.bodies.map((body) => body.id));
    const missingIds = ids.filter((id) => !currentBodyIds.has(id));
    if (missingIds.length > 0) throw new Error(`Unknown current moving body IDs: ${missingIds.join(", ")}`);
    if (!ids.includes(sourceReference.bodyId)) throw new Error("The source face must belong to a moving body");
    if (ids.includes(targetReference.bodyId)) throw new Error("The target face must remain fixed during alignment");
    if (relation !== "opposed" && relation !== "same") throw new Error(`Unsupported planar-face relation: ${String(relation)}`);
    if (!Number.isFinite(gapMm)) throw new Error("Planar-face alignment gap must be finite");
    const sourceBody = state.bodies.find((body) => body.id === sourceReference.bodyId);
    const targetBody = state.bodies.find((body) => body.id === targetReference.bodyId);
    const sourceFace = sourceBody.faces.find((face) => face.id === sourceReference.faceId);
    const targetFace = targetBody?.faces.find((face) => face.id === targetReference.faceId);
    if (!sourceFace) throw new Error(`Unknown current source face: ${sourceReference.bodyId}:${sourceReference.faceId}`);
    if (!targetFace) throw new Error(`Unknown current target face: ${targetReference.bodyId}:${targetReference.faceId}`);
    if (!sourceFace.planar) throw new Error("The source face must be planar");
    if (!targetFace.planar) throw new Error("The target face must be planar");
    const sourceNormal = normalize(sourceFace.normal, "Source face normal");
    const fixedNormal = normalize(targetFace.normal, "Target face normal");
    const targetNormal = relation === "opposed" ? scale(fixedNormal, -1) : fixedNormal;
    const destinationMm = add(targetFace.centerMm, scale(fixedNormal, gapMm));
    const deltaMm = subtract(destinationMm, sourceFace.centerMm);
    await this.runtime.mutate(nativeFunction`async function (RotateFactory, MoveFactory, Vector, Quaternion, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      const items = args.ids.map(find);
      this.selection.selected.removeAll();
      let failure;
      const command = new this.commands.GroupSelectedCommand(this);
      command.remember = false;
      command.execute = async function () {
        try {
          const sourceNormal = new Vector(...args.sourceNormal).normalize();
          const targetNormal = new Vector(...args.targetNormal).normalize();
          if (sourceNormal.dot(targetNormal) < 1 - 1e-12) {
            const rotate = new RotateFactory(editor).resource(this);
            rotate.items = items;
            rotate.pivot.fromArray(args.pivot);
            rotate.rotation.copy(new Quaternion().setFromUnitVectors(sourceNormal, targetNormal));
            await rotate.commit();
          }
          if (args.delta.some(value => Math.abs(value) > 1e-12)) {
            const move = new MoveFactory(editor).resource(this);
            move.items = args.ids.map(find);
            move.move.fromArray(args.delta);
            await move.commit();
          }
          return args.ids.map(find);
        } catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["RotateItemAndEmptyFactory", "MoveItemAndEmptyFactory", "Vector3", "Quaternion"], [{
      ids,
      pivot: toMeters(sourceFace.centerMm),
      sourceNormal,
      targetNormal,
      delta: toMeters(deltaMm)
    }]);
    return await this.state();
  }
  async alignCylindricalFaces(ids, sourceReference, targetReference, relation, axialMode, axialOffsetMm, rotationAroundAxisDeg, revision) {
    const state = await this.assertRevision(revision);
    if (ids.length === 0) throw new Error("At least one moving body ID is required");
    if (new Set(ids).size !== ids.length) throw new Error("Moving body IDs must be unique");
    const currentBodyIds = new Set(state.bodies.map((body) => body.id));
    const missingIds = ids.filter((id) => !currentBodyIds.has(id));
    if (missingIds.length > 0) throw new Error(`Unknown current moving body IDs: ${missingIds.join(", ")}`);
    if (!ids.includes(sourceReference.bodyId)) throw new Error("The source face must belong to a moving body");
    if (ids.includes(targetReference.bodyId)) throw new Error("The target face must remain fixed during alignment");
    if (relation !== "opposed" && relation !== "same") throw new Error(`Unsupported cylindrical-axis relation: ${String(relation)}`);
    if (axialMode !== "preserve" && axialMode !== "anchor") throw new Error(`Unsupported cylindrical axial mode: ${String(axialMode)}`);
    if (!Number.isFinite(axialOffsetMm)) throw new Error("Cylindrical axial offset must be finite");
    if (axialMode === "preserve" && axialOffsetMm !== 0) throw new Error("Cylindrical axial offset is available only in anchor mode");
    if (!Number.isFinite(rotationAroundAxisDeg)) throw new Error("Cylindrical rotation around axis must be finite");
    const sourceBody = state.bodies.find((body) => body.id === sourceReference.bodyId);
    const targetBody = state.bodies.find((body) => body.id === targetReference.bodyId);
    const sourceFace = sourceBody.faces.find((face) => face.id === sourceReference.faceId);
    const targetFace = targetBody?.faces.find((face) => face.id === targetReference.faceId);
    if (!sourceFace) throw new Error(`Unknown current source face: ${sourceReference.bodyId}:${sourceReference.faceId}`);
    if (!targetFace) throw new Error(`Unknown current target face: ${targetReference.bodyId}:${targetReference.faceId}`);
    if (sourceFace.surfaceType !== "Cylinder" || !sourceFace.axisOriginMm || !sourceFace.axisDirection) {
      throw new Error("The source face must be cylindrical with an exact native axis");
    }
    if (targetFace.surfaceType !== "Cylinder" || !targetFace.axisOriginMm || !targetFace.axisDirection) {
      throw new Error("The target face must be cylindrical with an exact native axis");
    }
    const sourceAxis = normalize(sourceFace.axisDirection, "Source cylinder axis");
    const fixedAxis = normalize(targetFace.axisDirection, "Target cylinder axis");
    const targetAxis = relation === "opposed" ? scale(fixedAxis, -1) : fixedAxis;
    const betweenOrigins = subtract(targetFace.axisOriginMm, sourceFace.axisOriginMm);
    const deltaMm = axialMode === "anchor" ? subtract(add(targetFace.axisOriginMm, scale(fixedAxis, axialOffsetMm)), sourceFace.axisOriginMm) : subtract(betweenOrigins, scale(fixedAxis, betweenOrigins.reduce((sum, value, index) => sum + value * fixedAxis[index], 0)));
    await this.runtime.mutate(nativeFunction`async function (RotateFactory, MoveFactory, Vector, Quaternion, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      const items = args.ids.map(find);
      this.selection.selected.removeAll();
      let failure;
      const command = new this.commands.GroupSelectedCommand(this);
      command.remember = false;
      command.execute = async function () {
        try {
          const sourceAxis = new Vector(...args.sourceAxis).normalize();
          const targetAxis = new Vector(...args.targetAxis).normalize();
          if (sourceAxis.dot(targetAxis) < 1 - 1e-12) {
            const rotate = new RotateFactory(editor).resource(this);
            rotate.items = items;
            rotate.pivot.fromArray(args.pivot);
            rotate.rotation.copy(new Quaternion().setFromUnitVectors(sourceAxis, targetAxis));
            await rotate.commit();
          }
          if (args.delta.some(value => Math.abs(value) > 1e-12)) {
            const move = new MoveFactory(editor).resource(this);
            move.items = args.ids.map(find);
            move.move.fromArray(args.delta);
            await move.commit();
          }
          if (Math.abs(args.rollRadians) > 1e-12) {
            const roll = new RotateFactory(editor).resource(this);
            roll.items = args.ids.map(find);
            roll.pivot.fromArray(args.targetOrigin);
            roll.rotation.copy(new Quaternion().setFromAxisAngle(new Vector(...args.fixedAxis).normalize(), args.rollRadians));
            await roll.commit();
          }
          return args.ids.map(find);
        } catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["RotateItemAndEmptyFactory", "MoveItemAndEmptyFactory", "Vector3", "Quaternion"], [{
      ids,
      pivot: toMeters(sourceFace.axisOriginMm),
      sourceAxis,
      targetAxis,
      fixedAxis,
      delta: toMeters(deltaMm),
      targetOrigin: toMeters(targetFace.axisOriginMm),
      rollRadians: degreesToRadians(rotationAroundAxisDeg)
    }]);
    return await this.state();
  }
  async alignVertices(ids, sourceReference, targetReference, offsetMm, revision) {
    const state = await this.assertRevision(revision);
    if (ids.length === 0) throw new Error("At least one moving body ID is required");
    if (new Set(ids).size !== ids.length) throw new Error("Moving body IDs must be unique");
    const currentBodyIds = new Set(state.bodies.map((body) => body.id));
    const missingIds = ids.filter((id) => !currentBodyIds.has(id));
    if (missingIds.length > 0) throw new Error(`Unknown current moving body IDs: ${missingIds.join(", ")}`);
    if (!ids.includes(sourceReference.bodyId)) throw new Error("The source vertex must belong to a moving body");
    if (ids.includes(targetReference.bodyId)) throw new Error("The target vertex must remain fixed during alignment");
    if (offsetMm.some((value) => !Number.isFinite(value))) throw new Error("Vertex alignment offset must be finite");
    requireVertexReference(state, sourceReference, "Source vertex");
    requireVertexReference(state, targetReference, "Target vertex");
    const sourceVertex = state.bodies.find((body) => body.id === sourceReference.bodyId).vertices.find((vertex) => vertex.id === sourceReference.vertexId);
    const targetVertex = state.bodies.find((body) => body.id === targetReference.bodyId).vertices.find((vertex) => vertex.id === targetReference.vertexId);
    const destinationMm = add(targetVertex.positionMm, offsetMm);
    const deltaMm = subtract(destinationMm, sourceVertex.positionMm);
    if (!deltaMm.some((value) => Math.abs(value) > 1e-12)) {
      throw new Error("Vertex alignment would not move the selected bodies");
    }
    await this.runtime.mutate(nativeFunction`async function (MoveFactory, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      const items = args.ids.map(find);
      this.selection.selected.removeAll();
      let failure;
      const command = new this.commands.GroupSelectedCommand(this);
      command.remember = false;
      command.execute = async function () {
        try {
          const move = new MoveFactory(editor).resource(this);
          move.items = items;
          move.move.fromArray(args.delta);
          await move.commit();
          return args.ids.map(find);
        } catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["MoveItemAndEmptyFactory"], [{ ids, delta: toMeters(deltaMm) }]);
    return await this.state();
  }
  async alignLinearEdges(ids, sourceReference, targetReference, relation, axialOffsetMm, rotationAroundAxisDeg, revision) {
    const state = await this.assertRevision(revision);
    if (ids.length === 0) throw new Error("At least one moving body ID is required");
    if (new Set(ids).size !== ids.length) throw new Error("Moving body IDs must be unique");
    const currentBodyIds = new Set(state.bodies.map((body) => body.id));
    const missingIds = ids.filter((id) => !currentBodyIds.has(id));
    if (missingIds.length > 0) throw new Error(`Unknown current moving body IDs: ${missingIds.join(", ")}`);
    if (!ids.includes(sourceReference.bodyId)) throw new Error("The source edge must belong to a moving body");
    if (ids.includes(targetReference.bodyId)) throw new Error("The target edge must remain fixed during alignment");
    if (relation !== "opposed" && relation !== "same") throw new Error(`Unsupported linear-edge relation: ${String(relation)}`);
    if (!Number.isFinite(axialOffsetMm)) throw new Error("Linear-edge axial offset must be finite");
    if (!Number.isFinite(rotationAroundAxisDeg)) throw new Error("Linear-edge rotation around axis must be finite");
    const sourceBody = state.bodies.find((body) => body.id === sourceReference.bodyId);
    const targetBody = state.bodies.find((body) => body.id === targetReference.bodyId);
    const sourceEdge = sourceBody.edges.find((edge) => edge.id === sourceReference.edgeId);
    const targetEdge = targetBody?.edges.find((edge) => edge.id === targetReference.edgeId);
    if (!sourceEdge) throw new Error(`Unknown current source edge: ${sourceReference.bodyId}:${sourceReference.edgeId}`);
    if (!targetEdge) throw new Error(`Unknown current target edge: ${targetReference.bodyId}:${targetReference.edgeId}`);
    if (!sourceEdge.line) throw new Error("The source edge must be an exact native Line");
    if (!targetEdge.line) throw new Error("The target edge must be an exact native Line");
    const sourceDirection = normalize(sourceEdge.tangent, "Source edge tangent");
    const fixedDirection = normalize(targetEdge.tangent, "Target edge tangent");
    const targetDirection = relation === "opposed" ? scale(fixedDirection, -1) : fixedDirection;
    const destinationMm = add(targetEdge.centerMm, scale(fixedDirection, axialOffsetMm));
    const deltaMm = subtract(destinationMm, sourceEdge.centerMm);
    const directionAlreadyAligned = dot(sourceDirection, targetDirection) >= 1 - 1e-12;
    const translationRequired = deltaMm.some((value) => Math.abs(value) > 1e-12);
    if (directionAlreadyAligned && !translationRequired && Math.abs(rotationAroundAxisDeg) <= 1e-12) {
      throw new Error("Linear-edge alignment would not transform the selected bodies");
    }
    await this.runtime.mutate(nativeFunction`async function (RotateFactory, MoveFactory, Vector, Quaternion, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      const items = args.ids.map(find);
      this.selection.selected.removeAll();
      let failure;
      const command = new this.commands.GroupSelectedCommand(this);
      command.remember = false;
      command.execute = async function () {
        try {
          const sourceDirection = new Vector(...args.sourceDirection).normalize();
          const targetDirection = new Vector(...args.targetDirection).normalize();
          if (sourceDirection.dot(targetDirection) < 1 - 1e-12) {
            const rotate = new RotateFactory(editor).resource(this);
            rotate.items = items;
            rotate.pivot.fromArray(args.sourcePivot);
            rotate.rotation.copy(new Quaternion().setFromUnitVectors(sourceDirection, targetDirection));
            await rotate.commit();
          }
          if (args.delta.some(value => Math.abs(value) > 1e-12)) {
            const move = new MoveFactory(editor).resource(this);
            move.items = args.ids.map(find);
            move.move.fromArray(args.delta);
            await move.commit();
          }
          if (Math.abs(args.rollRadians) > 1e-12) {
            const roll = new RotateFactory(editor).resource(this);
            roll.items = args.ids.map(find);
            roll.pivot.fromArray(args.targetPivot);
            roll.rotation.copy(new Quaternion().setFromAxisAngle(new Vector(...args.fixedDirection).normalize(), args.rollRadians));
            await roll.commit();
          }
          return args.ids.map(find);
        } catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["RotateItemAndEmptyFactory", "MoveItemAndEmptyFactory", "Vector3", "Quaternion"], [{
      ids,
      sourcePivot: toMeters(sourceEdge.centerMm),
      targetPivot: toMeters(destinationMm),
      sourceDirection,
      targetDirection,
      fixedDirection,
      delta: toMeters(deltaMm),
      rollRadians: degreesToRadians(rotationAroundAxisDeg)
    }]);
    return await this.state();
  }
  async createBox(originMm, sizeMm, name, revision) {
    if (revision) await this.assertRevision(revision);
    const origin = toMeters(originMm);
    const size = toMeters(sizeMm);
    await this.runtime.mutate(nativeFunction`async function (Factory, Vector, args) {
      ${commandStart("ThreePointBoxCommand")}
      const [x, y, z] = args.origin;
      const [width, depth, height] = args.size;
      factory.p1 = new Vector(x, y, z);
      factory.p2 = new Vector(x + width, y, z);
      factory.p3 = new Vector(x + width, y + depth, z);
      factory.p4 = new Vector(x + width, y + depth, z + height);
      const created = await factory.commit();
      if (args.name && created) for (const view of (Array.isArray(created) ? created : [created])) nativeApi.db.nodes.setName(nativeApi.db.nodes.item2key(view), args.name);
      return created;
      } catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["ThreePointBoxFactory", "Vector3"], [{ origin, size, name: name ?? null }]);
    return await this.state();
  }
  async createSphere(centerMm, radiusMm, name, revision) {
    if (revision) await this.assertRevision(revision);
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${commandStart("SphereCommand")}
      factory.center.fromArray(args.center);
      factory.radius = args.radius;
      const created = await factory.commit();
      if (args.name && created) for (const view of (Array.isArray(created) ? created : [created])) nativeApi.db.nodes.setName(nativeApi.db.nodes.item2key(view), args.name);
      return created;
      } catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["PossiblyBooleanSphereFactory"], [{ center: toMeters(centerMm), radius: millimetersToMeters(radiusMm), name: name ?? null }]);
    return await this.state();
  }
  async createCylinder(centerMm, radiusMm, heightMm, name, revision, axis = [0, 0, 1]) {
    if (revision) await this.assertRevision(revision);
    await this.runtime.mutate(nativeFunction`async function (Factory, Vector, Quaternion, args) {
      ${commandStart("CylinderCommand")}
      factory.center.fromArray(args.center);
      factory.orientation.copy(new Quaternion().setFromUnitVectors(new Vector(0, 0, 1), new Vector(...args.axis).normalize()));
      factory.radius = args.radius;
      factory.height = args.height;
      const created = await factory.commit();
      if (args.name && created) for (const view of (Array.isArray(created) ? created : [created])) nativeApi.db.nodes.setName(nativeApi.db.nodes.item2key(view), args.name);
      return created;
      } catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["PossiblyBooleanCylinderFactory", "Vector3", "Quaternion"], [{ center: toMeters(centerMm), radius: millimetersToMeters(radiusMm), height: millimetersToMeters(heightMm), name: name ?? null, axis }]);
    return await this.state();
  }
  async createCone(bottomCenterMm, bottomRadiusMm, topRadiusMm, heightMm, axis, radialDirection, name, revision) {
    await this.assertRevision(revision);
    if (!Number.isFinite(bottomRadiusMm) || bottomRadiusMm <= 0) throw new Error("Cone bottom radius must be positive");
    if (!Number.isFinite(topRadiusMm) || topRadiusMm < 0) throw new Error("Cone top radius must be nonnegative");
    if (!Number.isFinite(heightMm) || heightMm <= 0) throw new Error("Cone height must be positive");
    if (Math.abs(bottomRadiusMm - topRadiusMm) <= 1e-9) {
      throw new Error("Cone and frustum require unequal radii; use a cylinder for equal radii");
    }
    const frame = frameFromOriginNormalX(bottomCenterMm, axis, radialDirection);
    const bottomOuterMm = add(frame.originMm, scale(frame.xDirection, bottomRadiusMm));
    const topCenterMm = add(frame.originMm, scale(frame.normal, heightMm));
    const profilePointsMm = topRadiusMm === 0 ? [frame.originMm, bottomOuterMm, topCenterMm] : [frame.originMm, bottomOuterMm, add(topCenterMm, scale(frame.xDirection, topRadiusMm)), topCenterMm];
    await this.runtime.mutate(nativeFunction`async function (CurveFactory, RevolveFactory, Vector, CurveType, args) {
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new this.commands.RevolveCommand(this);
      command.remember = false;
      command.execute = async function () {
        try {
          const existingRegionIds = new Set();
          for (const [versionId, item] of nativeApi.geo.geometryModel) {
            if (!nativeApi.geo.automatics.has(versionId) || item.view?.constructor?.name !== 'SketchIsland') continue;
            for (let index = 0; index < (item.view.regions?.length ?? 0); index += 1) {
              const region = item.view.regions.get(index);
              if (region) existingRegionIds.add(String(region.versionId));
            }
          }
          const profile = new CurveFactory(editor).resource(this);
          profile.points = args.points.map(point => new Vector(...point));
          profile.type = CurveType.Polyline;
          profile.closed = true;
          let profiles = await profile.commit();
          profiles = Array.isArray(profiles) ? profiles : [profiles];
          const regions = [];
          for (const [versionId, item] of nativeApi.geo.geometryModel) {
            if (!nativeApi.geo.automatics.has(versionId) || item.view?.constructor?.name !== 'SketchIsland') continue;
            for (let index = 0; index < (item.view.regions?.length ?? 0); index += 1) {
              const region = item.view.regions.get(index);
              if (region && !existingRegionIds.has(String(region.versionId))) regions.push(region);
            }
          }
          if (regions.length !== 1) throw new Error('Cone profile did not create exactly one native Region');
          const revolve = new RevolveFactory(editor).resource(this);
          revolve.regions = regions;
          revolve.origin.fromArray(args.center);
          revolve.axis.fromArray(args.axis).normalize();
          revolve.degrees = 360;
          let created = await revolve.commit();
          created = Array.isArray(created) ? created : [created];
          if (args.name) {
            for (const view of profiles) nativeApi.db.nodes.setName(nativeApi.db.nodes.item2key(view), args.name + ' profile');
            for (const view of created) nativeApi.db.nodes.setName(nativeApi.db.nodes.item2key(view), args.name);
          }
          return created;
        } catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["CurveFactory", "RevolveFactory", "Vector3", "CurveType"], [{
      points: profilePointsMm.map(toMeters),
      center: toMeters(frame.originMm),
      axis: frame.normal,
      name: name ?? null
    }]);
    return await this.state();
  }
  async createTorus(centerMm, majorRadiusMm, minorRadiusMm, axis, radialDirection, name, revision) {
    await this.assertRevision(revision);
    if (!Number.isFinite(minorRadiusMm) || minorRadiusMm <= 0) throw new Error("Torus minor radius must be positive");
    if (!Number.isFinite(majorRadiusMm) || majorRadiusMm <= minorRadiusMm) {
      throw new Error("Ring-torus major radius must be greater than its minor radius");
    }
    const frame = frameFromOriginNormalX(centerMm, axis, radialDirection);
    const profileCenterMm = add(frame.originMm, scale(frame.xDirection, majorRadiusMm));
    await this.runtime.mutate(nativeFunction`async function (CircleFactory, RevolveFactory, Vector, Quaternion, args) {
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new this.commands.RevolveCommand(this);
      command.remember = false;
      command.execute = async function () {
        try {
          const profile = new CircleFactory(editor).resource(this);
          profile.center.fromArray(args.profileCenter);
          profile.orientation.copy(new Quaternion().setFromUnitVectors(
            new Vector(0, 0, 1),
            new Vector(...args.profileNormal).normalize(),
          ));
          profile.point.copy(profile.center).add(new Vector(args.minorRadius, 0, 0).applyQuaternion(profile.orientation));
          let profiles = await profile.commit();
          profiles = Array.isArray(profiles) ? profiles : [profiles];
          const revolve = new RevolveFactory(editor).resource(this);
          revolve.curves = profiles;
          revolve.origin.fromArray(args.center);
          revolve.axis.fromArray(args.axis).normalize();
          revolve.degrees = 360;
          let created = await revolve.commit();
          created = Array.isArray(created) ? created : [created];
          if (args.name) {
            for (const view of profiles) nativeApi.db.nodes.setName(nativeApi.db.nodes.item2key(view), args.name + ' profile');
            for (const view of created) nativeApi.db.nodes.setName(nativeApi.db.nodes.item2key(view), args.name);
          }
          return created;
        } catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["CenterCircleFactory", "RevolveFactory", "Vector3", "Quaternion"], [{
      center: toMeters(frame.originMm),
      profileCenter: toMeters(profileCenterMm),
      profileNormal: frame.yDirection,
      axis: frame.normal,
      minorRadius: millimetersToMeters(minorRadiusMm),
      name: name ?? null
    }]);
    return await this.state();
  }
  async createPolyline(pointsMm, closed, revision, plane) {
    let worldPoints;
    if (plane) {
      const resolvedPlane = await this.resolveCurrentPlane(plane, revision);
      worldPoints = pointsMm.map((point) => {
        if (point.length !== 2) throw new Error("Plane-local polyline points must contain two coordinates");
        return localPointToWorld(resolvedPlane, point);
      });
    } else {
      if (pointsMm.some((point) => point.length !== 3)) throw new Error("World-space polyline points must contain three coordinates");
      if (revision) await this.assertRevision(revision);
      worldPoints = pointsMm;
    }
    await this.runtime.mutate(`async function (Factory, Vector, CurveType, args) {
      ${commandStart("CurveCommand")}
      factory.points = args.points.map(point => new Vector(...point));
      factory.type = CurveType.Polyline;
      factory.closed = args.closed;
      ${commandEnd}
    }`, ["CurveFactory", "Vector3", "CurveType"], [{ points: worldPoints.map(toMeters), closed }]);
    return await this.state();
  }
  async createNurbsCurve(pointsMm, closed, revision) {
    if (pointsMm.length < 3) throw new Error("NURBS curve requires at least three interpolation points");
    if (revision) await this.assertRevision(revision);
    await this.runtime.mutate(`async function (Factory, Vector, CurveType, args) {
      ${commandStart("CurveCommand")}
      factory.points = args.points.map(point => new Vector(...point));
      factory.type = CurveType.NURBS;
      factory.closed = args.closed;
      ${commandEnd}
    }`, ["CurveFactory", "Vector3", "CurveType"], [{ points: pointsMm.map(toMeters), closed }]);
    return await this.state();
  }
  async createHelix(axisStartMm, axisEndMm, radiusMm, turns, radialDirection, handedness, revision) {
    if (revision) await this.assertRevision(revision);
    if (!Number.isFinite(radiusMm) || radiusMm <= 0) throw new Error("Helix radius must be positive");
    if (!Number.isFinite(turns) || turns <= 0) throw new Error("Helix turns must be positive");
    turns = requireWholeHelixTurns(turns);
    const axis = axisEndMm.map((value, index) => value - axisStartMm[index]);
    const axisLength = Math.hypot(...axis);
    if (!(axisLength > 1e-9)) throw new Error("Helix axis must have nonzero length");
    const axisUnit = axis.map((value) => value / axisLength);
    const projection = radialDirection.reduce((sum, value, index) => sum + value * axisUnit[index], 0);
    const radial = radialDirection.map((value, index) => value - projection * axisUnit[index]);
    const radialLength = Math.hypot(...radial);
    if (!(radialLength > 1e-9)) throw new Error("Helix radial direction must not be parallel to its axis");
    const radiusPointMm = axisEndMm.map((value, index) => value + radial[index] / radialLength * radiusMm);
    await this.runtime.mutate(`async function (Factory, Vector, args) {
      ${commandStart("SpiralCommand")}
      factory.p1 = new Vector(...args.axisStart);
      factory.p2 = new Vector(...args.axisEnd);
      factory.p3 = new Vector(...args.radiusPoint);
      factory.radius = args.radius;
      factory.turns = args.turns;
      factory.spiralPitch = 0;
      factory.handedness = args.handedness;
      ${commandEnd}
    }`, ["SpiralFactory", "Vector3"], [{
      axisStart: toMeters(axisStartMm),
      axisEnd: toMeters(axisEndMm),
      radiusPoint: toMeters(radiusPointMm),
      radius: millimetersToMeters(radiusMm),
      turns,
      handedness: handedness === "right"
    }]);
    return await this.state();
  }
  async createCircle(centerMm, radiusMm, revision, normal = [0, 0, 1], plane) {
    let worldCenter;
    let worldNormal = normal;
    if (plane) {
      if (centerMm.length !== 2) throw new Error("Plane-local circle centers must contain two coordinates");
      const resolvedPlane = await this.resolveCurrentPlane(plane, revision);
      worldCenter = localPointToWorld(resolvedPlane, centerMm);
      worldNormal = resolvedPlane.normal;
    } else {
      if (centerMm.length !== 3) throw new Error("World-space circle centers must contain three coordinates");
      if (revision) await this.assertRevision(revision);
      worldCenter = centerMm;
    }
    await this.runtime.mutate(`async function (Factory, Vector, Quaternion, args) {
      ${commandStart("CenterCircleCommand")}
      factory.center.fromArray(args.center);
      factory.orientation.copy(new Quaternion().setFromUnitVectors(new Vector(0, 0, 1), new Vector(...args.normal).normalize()));
      factory.point.copy(factory.center).add(new Vector(args.radius, 0, 0).applyQuaternion(factory.orientation));
      ${commandEnd}
    }`, ["CenterCircleFactory", "Vector3", "Quaternion"], [{ center: toMeters(worldCenter), radius: millimetersToMeters(radiusMm), normal: worldNormal }]);
    return await this.state();
  }
  async createTwoPointCircle(diameterStartMm, diameterEndMm, revision, normal = [0, 0, 1], plane) {
    let diameterStart;
    let diameterEnd;
    let worldNormal;
    if (plane) {
      if (diameterStartMm.length !== 2 || diameterEndMm.length !== 2) {
        throw new Error("Plane-local two-point circle endpoints must contain two coordinates");
      }
      const resolvedPlane = await this.resolveCurrentPlane(plane, revision);
      diameterStart = localPointToWorld(resolvedPlane, diameterStartMm);
      diameterEnd = localPointToWorld(resolvedPlane, diameterEndMm);
      worldNormal = normalize(resolvedPlane.normal, "Two-point circle plane normal");
    } else {
      if (diameterStartMm.length !== 3 || diameterEndMm.length !== 3) {
        throw new Error("World-space two-point circle endpoints must contain three coordinates");
      }
      if (revision) await this.assertRevision(revision);
      diameterStart = diameterStartMm;
      diameterEnd = diameterEndMm;
      worldNormal = normalize(normal, "Two-point circle plane normal");
    }
    const diameter = subtract(diameterEnd, diameterStart);
    const diameterLength = Math.hypot(...diameter);
    if (diameterLength <= 1e-9) throw new Error("Two-point circle diameter endpoints must be distinct");
    if (Math.abs(dot(diameter, worldNormal)) > diameterLength * 1e-9) {
      throw new Error("Two-point circle plane normal must be perpendicular to its diameter");
    }
    await this.runtime.mutate(`async function (Factory, Vector, Quaternion, args) {
      ${commandStart("TwoPointCircleCommand")}
      factory.isKnife = false;
      factory.orientation.copy(new Quaternion().setFromUnitVectors(new Vector(0, 0, 1), new Vector(...args.normal).normalize()));
      factory.p1.fromArray(args.diameterStart);
      factory.p2.fromArray(args.diameterEnd);
      ${commandEnd}
    }`, ["KnifeTwoPointCircleFactory", "Vector3", "Quaternion"], [{
      diameterStart: toMeters(diameterStart),
      diameterEnd: toMeters(diameterEnd),
      normal: worldNormal
    }]);
    return await this.state();
  }
  async createThreePointCircle(firstMm, secondMm, thirdMm, revision, plane) {
    let first;
    let second;
    let third;
    if (plane) {
      if (firstMm.length !== 2 || secondMm.length !== 2 || thirdMm.length !== 2) {
        throw new Error("Plane-local three-point circle points must contain two coordinates");
      }
      const resolvedPlane = await this.resolveCurrentPlane(plane, revision);
      first = localPointToWorld(resolvedPlane, firstMm);
      second = localPointToWorld(resolvedPlane, secondMm);
      third = localPointToWorld(resolvedPlane, thirdMm);
    } else {
      if (firstMm.length !== 3 || secondMm.length !== 3 || thirdMm.length !== 3) {
        throw new Error("World-space three-point circle points must contain three coordinates");
      }
      if (revision) await this.assertRevision(revision);
      first = firstMm;
      second = secondMm;
      third = thirdMm;
    }
    threePointCircleGeometry(first, second, third, "Three-point circle");
    await this.runtime.mutate(`async function (Factory, args) {
      ${commandStart("ThreePointCircleCommand")}
      factory.isKnife = false;
      factory.p1.fromArray(args.first);
      factory.p2.fromArray(args.second);
      factory.p3.fromArray(args.third);
      ${commandEnd}
    }`, ["KnifeThreePointCircleFactory"], [{
      first: toMeters(first),
      second: toMeters(second),
      third: toMeters(third)
    }]);
    return await this.state();
  }
  async createCenterArc(centerMm, radiusMm, startAngleDegrees, sweepAngleDegrees, revision, normal = [0, 0, 1], xDirection = [1, 0, 0], plane) {
    if (!Number.isFinite(radiusMm) || radiusMm <= 0) throw new Error("Arc radius must be positive");
    if (!Number.isFinite(startAngleDegrees)) throw new Error("Arc start angle must be finite");
    if (!Number.isFinite(sweepAngleDegrees) || sweepAngleDegrees === 0 || Math.abs(sweepAngleDegrees) >= 360) {
      throw new Error("Arc sweep angle must be nonzero and have magnitude less than 360 degrees");
    }
    let worldCenter;
    let baseX;
    let baseY;
    let worldNormal;
    if (plane) {
      if (centerMm.length !== 2) throw new Error("Plane-local arc centers must contain two coordinates");
      const resolvedPlane = await this.resolveCurrentPlane(plane, revision);
      worldCenter = localPointToWorld(resolvedPlane, centerMm);
      baseX = resolvedPlane.xDirection;
      baseY = resolvedPlane.yDirection;
      worldNormal = resolvedPlane.normal;
    } else {
      if (centerMm.length !== 3) throw new Error("World-space arc centers must contain three coordinates");
      if (revision) await this.assertRevision(revision);
      const frame = frameFromOriginNormalX(centerMm, normal, xDirection);
      worldCenter = frame.originMm;
      baseX = frame.xDirection;
      baseY = frame.yDirection;
      worldNormal = frame.normal;
    }
    const pointAt = (degrees) => {
      const radians = degreesToRadians(degrees);
      return add(worldCenter, scale(add(scale(baseX, Math.cos(radians)), scale(baseY, Math.sin(radians))), radiusMm));
    };
    const start = pointAt(startAngleDegrees);
    const end = pointAt(startAngleDegrees + sweepAngleDegrees);
    await this.runtime.mutate(`async function (Factory, Vector, Quaternion, args) {
      ${commandStart("CenterPointArcCommand")}
      factory.isKnife = false;
      factory.center.fromArray(args.center);
      factory.orientation.copy(new Quaternion().setFromUnitVectors(new Vector(0, 0, 1), new Vector(...args.normal).normalize()));
      factory.p2.fromArray(args.start);
      factory.p3.fromArray(args.end);
      factory.lastSense = true;
      ${commandEnd}
    }`, ["KnifeCenterPointArcFactory", "Vector3", "Quaternion"], [{
      center: toMeters(worldCenter),
      start: toMeters(start),
      end: toMeters(end),
      normal: sweepAngleDegrees > 0 ? worldNormal : scale(worldNormal, -1)
    }]);
    return await this.state();
  }
  async createThreePointArc(startMm, throughMm, endMm, revision, plane) {
    let start;
    let through;
    let end;
    if (plane) {
      if (startMm.length !== 2 || throughMm.length !== 2 || endMm.length !== 2) {
        throw new Error("Plane-local three-point arc points must contain two coordinates");
      }
      const resolvedPlane = await this.resolveCurrentPlane(plane, revision);
      start = localPointToWorld(resolvedPlane, startMm);
      through = localPointToWorld(resolvedPlane, throughMm);
      end = localPointToWorld(resolvedPlane, endMm);
    } else {
      if (startMm.length !== 3 || throughMm.length !== 3 || endMm.length !== 3) {
        throw new Error("World-space three-point arc points must contain three coordinates");
      }
      if (revision) await this.assertRevision(revision);
      start = startMm;
      through = throughMm;
      end = endMm;
    }
    const { center, normal } = threePointCircleGeometry(start, through, end, "Three-point arc");
    await this.runtime.mutate(`async function (Factory, Vector, Quaternion, args) {
      ${commandStart("ThreePointArcCommand")}
      factory.isKnife = false;
      factory.center.fromArray(args.center);
      factory.orientation.copy(new Quaternion().setFromUnitVectors(new Vector(0, 0, 1), new Vector(...args.normal).normalize()));
      factory.p2.fromArray(args.start);
      factory.p3.fromArray(args.end);
      factory.lastSense = true;
      ${commandEnd}
    }`, ["KnifeCenterPointArcFactory", "Vector3", "Quaternion"], [{
      center: toMeters(center),
      start: toMeters(start),
      end: toMeters(end),
      normal
    }]);
    return await this.state();
  }
  async createTangentArc(bodyId, segmentEntityId, startAt, endMm, flipTangent, revision, plane) {
    const state = await this.assertRevision(revision);
    if (state.bodies.find((body) => body.id === bodyId)?.type !== "Wire") {
      throw new Error(`Tangent arc requires a current Wire body: ${bodyId}`);
    }
    if (!Number.isInteger(segmentEntityId) || segmentEntityId <= 0) {
      throw new Error("Tangent arc segment entity ID must be a positive integer");
    }
    let worldEnd;
    if (plane) {
      if (endMm.length !== 2) throw new Error("Plane-local tangent arc end must contain two coordinates");
      const resolvedPlane = await this.resolveCurrentPlane(plane, revision);
      worldEnd = localPointToWorld(resolvedPlane, endMm);
    } else {
      if (endMm.length !== 3) throw new Error("World-space tangent arc end must contain three coordinates");
      worldEnd = endMm;
    }
    await this.runtime.mutate(nativeFunction`async function (Factory, Vector, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      const wire = find(args.bodyId);
      if (wire?.constructor?.name !== 'Wire') throw new Error('Tangent arc source is no longer a Wire');
      let segment;
      let edge;
      for (const candidate of Array.from(wire.segments ?? [])) {
        const model = nativeApi.db.lookupTopologyItem(candidate);
        if (Number(model?.Id?.()) !== args.segmentEntityId) continue;
        segment = candidate;
        edge = model;
        break;
      }
      if (!segment || !edge) throw new Error('Stale or unknown tangent arc segment: ' + args.segmentEntityId);
      const parameter = args.startAt === 'start' ? 0 : 1;
      const anchor = edge.GetPointAndTangent(parameter);
      const endpoint = new Vector(...args.end);
      const dx = endpoint.x - anchor.position.x;
      const dy = endpoint.y - anchor.position.y;
      const dz = endpoint.z - anchor.position.z;
      const distanceSquared = dx * dx + dy * dy + dz * dz;
      if (distanceSquared <= 1e-24) throw new Error('Tangent arc end must differ from its source endpoint');
      const tangent = anchor.tangent;
      const cx = tangent.y * dz - tangent.z * dy;
      const cy = tangent.z * dx - tangent.x * dz;
      const cz = tangent.x * dy - tangent.y * dx;
      if (cx * cx + cy * cy + cz * cz <= 1e-24 * distanceSquared) {
        throw new Error('Tangent arc end must not lie on the source tangent line');
      }
      let failure;
      const command = new editor.commands.TangentArcCommand(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.segment = segment;
          factory.point1.copy(anchor.position);
          factory.point2.copy(endpoint);
          factory.flipTangent = args.flipTangent;
          return await factory.commit();
        } catch (error) {
          failure = error;
          throw error;
        }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["TangentArcFactory", "Vector3"], [{
      bodyId,
      segmentEntityId,
      startAt,
      end: toMeters(worldEnd),
      flipTangent
    }]);
    return await this.state();
  }
  async createTangentCircle(first, second, solutionPointMm, radiusMm, revision, normal = [0, 0, 1], plane) {
    const state = await this.assertRevision(revision);
    if (first.bodyId === second.bodyId && first.segmentEntityId === second.segmentEntityId) {
      throw new Error("Tangent-circle segment references must be different");
    }
    if (!Number.isFinite(radiusMm) || radiusMm <= 0) throw new Error("Tangent-circle radius must be positive");
    const invalidBodies = [first, second].filter((reference) => state.bodies.find((body) => body.id === reference.bodyId)?.type !== "Wire");
    if (invalidBodies.length > 0) {
      throw new Error(`Tangent circle requires current Wire bodies: ${invalidBodies.map((reference) => reference.bodyId).join(", ")}`);
    }
    let worldSolutionPoint;
    let worldNormal;
    if (plane) {
      if (solutionPointMm.length !== 2) throw new Error("Plane-local tangent-circle solution points must contain two coordinates");
      const resolvedPlane = await this.resolveCurrentPlane(plane, revision);
      worldSolutionPoint = localPointToWorld(resolvedPlane, solutionPointMm);
      worldNormal = resolvedPlane.normal;
    } else {
      if (solutionPointMm.length !== 3) throw new Error("World-space tangent-circle solution points must contain three coordinates");
      worldSolutionPoint = solutionPointMm;
      worldNormal = normalize(normal, "Tangent-circle plane normal");
    }
    const report = await this.listCurveDirections();
    if (report.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${report.revision}`);
    }
    for (const reference of [first, second]) {
      const curve = report.curves.find((candidate) => candidate.id === reference.bodyId);
      if (!curve?.segments.some((segment) => segment.entityId === reference.segmentEntityId)) {
        throw new Error(`Stale or unknown tangent-circle segment: ${reference.bodyId}:${reference.segmentEntityId}`);
      }
    }
    await this.runtime.mutate(nativeFunction`async function (Factory, Command, Vector, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      const segment = reference => {
        const wire = find(reference.bodyId);
        if (wire?.constructor?.name !== 'Wire') throw new Error('Tangent-circle source is no longer a Wire');
        for (const candidate of Array.from(wire.segments ?? [])) {
          const edge = nativeApi.db.lookupTopologyItem(candidate);
          if (Number(edge?.Id?.()) === reference.segmentEntityId) return candidate;
        }
        throw new Error('Stale or unknown tangent-circle segment: ' + reference.bodyId + ':' + reference.segmentEntityId);
      };
      editor.selection.selected.removeAll();
      let failure;
      const command = new Command(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.segment1 = segment(args.first);
          factory.segment2 = segment(args.second);
          factory.point.copy(new Vector(...args.solutionPoint));
          factory.normal.copy(new Vector(...args.normal));
          factory.radius = args.radius;
          return await factory.commit();
        } catch (error) {
          failure = error;
          throw error;
        }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["TangentCircleFactory", "TangentCircleCommand", "Vector3"], [{
      first,
      second,
      solutionPoint: toMeters(worldSolutionPoint),
      normal: worldNormal,
      radius: millimetersToMeters(radiusMm)
    }]);
    return await this.state();
  }
  async bridgeCurves(first, second, startContinuity, endContinuity, revision) {
    const state = await this.assertRevision(revision);
    const references = [first, second];
    const invalidBodies = references.filter((reference) => state.bodies.find((body) => body.id === reference.bodyId)?.type !== "Wire");
    if (invalidBodies.length > 0) {
      throw new Error(`Curve Bridge requires current Wire bodies: ${invalidBodies.map((reference) => reference.bodyId).join(", ")}`);
    }
    if (first.bodyId === second.bodyId && first.segmentEntityId === second.segmentEntityId && first.at === second.at) {
      throw new Error("Curve Bridge endpoint references must be different");
    }
    const report = await this.listCurveDirections();
    if (report.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${report.revision}`);
    }
    const resolve2 = (reference) => {
      const curve = report.curves.find((candidate) => candidate.id === reference.bodyId);
      const segment = curve?.segments.find((candidate) => candidate.entityId === reference.segmentEntityId);
      if (!segment) throw new Error(`Stale or unknown Curve Bridge segment: ${reference.bodyId}:${reference.segmentEntityId}`);
      return reference.at === "start" ? segment.startMm : segment.endMm;
    };
    const firstPoint = resolve2(first);
    const secondPoint = resolve2(second);
    if (dot(subtract(secondPoint, firstPoint), subtract(secondPoint, firstPoint)) <= 1e-18) {
      throw new Error("Curve Bridge endpoints must be distinct");
    }
    await this.runtime.mutate(nativeFunction`async function (Factory, Continuity, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      const segment = reference => {
        const wire = find(reference.bodyId);
        if (wire?.constructor?.name !== 'Wire') throw new Error('Curve Bridge source is no longer a Wire');
        for (const candidate of Array.from(wire.segments ?? [])) {
          const edge = nativeApi.db.lookupTopologyItem(candidate);
          if (Number(edge?.Id?.()) === reference.segmentEntityId) return candidate;
        }
        throw new Error('Stale or unknown Curve Bridge segment: ' + reference.bodyId + ':' + reference.segmentEntityId);
      };
      let failure;
      const command = new editor.commands.BridgeCurveCommand(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.start = segment(args.first);
          factory.t1 = args.first.at === 'start' ? 0 : 1;
          factory.end = segment(args.second);
          factory.t2 = args.second.at === 'start' ? 0 : 1;
          factory.startCurvature = Continuity[args.startContinuity];
          factory.endCurvature = Continuity[args.endContinuity];
          factory.trim = false;
          factory.pickClosestSenses();
          return await factory.commit();
        } catch (error) {
          failure = error;
          throw error;
        }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["BridgeCurveFactory", "ContinuityType"], [{
      first,
      second,
      startContinuity,
      endContinuity
    }]);
    return await this.state();
  }
  async bridgeShellEdges(first, second, startContinuity, endContinuity, revision) {
    const state = await this.assertRevision(revision);
    const references = [first, second];
    if (first.bodyId === second.bodyId && first.edgeId === second.edgeId) {
      throw new Error("Shell Edge Bridge requires two different source edges");
    }
    requireTopologySelection(state, references, "edge");
    const resolved = references.map((reference, index) => {
      const body = state.bodies.find((candidate) => candidate.id === reference.bodyId);
      if (body.type !== "Solid" && body.type !== "Sheet") {
        throw new Error(`Shell Edge Bridge source ${index + 1} must belong to a Solid or Sheet`);
      }
      const edge = body.edges.find((candidate) => candidate.id === reference.edgeId);
      if (!edge.vertexIds.includes(reference.vertexId)) {
        throw new Error(`Shell Edge Bridge vertex ${reference.vertexId} is not an endpoint of ${reference.bodyId}:${reference.edgeId}`);
      }
      const vertex = body.vertices?.find((candidate) => candidate.id === reference.vertexId);
      if (!vertex) throw new Error(`Shell Edge Bridge requires current native B-Rep vertex ${reference.bodyId}:${reference.vertexId}`);
      return { body, edge, vertex };
    });
    const delta = subtract(resolved[1].vertex.positionMm, resolved[0].vertex.positionMm);
    if (dot(delta, delta) <= 1e-18) throw new Error("Shell Edge Bridge endpoints must be distinct");
    await this.runtime.mutate(nativeFunction`async function (Factory, Command, Continuity, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      const edge = reference => {
        const view = find(reference.bodyId);
        if (view?.constructor?.name !== 'Solid' && view?.constructor?.name !== 'Sheet') {
          throw new Error('Shell Edge Bridge source is no longer a Solid or Sheet');
        }
        const index = view.high.edges.versionIds.indexOf(reference.edgeId);
        if (index < 0) throw new Error('Stale or unknown Shell Edge Bridge edge: ' + reference.bodyId + ':' + reference.edgeId);
        return view.high.edges.get(index);
      };
      const matches = (position, expected) => position &&
        (position.x - expected[0]) ** 2 +
        (position.y - expected[1]) ** 2 +
        (position.z - expected[2]) ** 2 <= 1e-18;
      editor.selection.selected.removeAll();
      let failure;
      const command = new Command(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          nativeApi.initializeBridge(factory, edge(args.first), edge(args.second), 'edge');
          if (!matches(factory.startPosition, args.firstPosition)) nativeApi.flipBridgeEnd(factory, 1);
          if (!matches(factory.endPosition, args.secondPosition)) nativeApi.flipBridgeEnd(factory, 2);
          if (!matches(factory.startPosition, args.firstPosition) || !matches(factory.endPosition, args.secondPosition)) {
            throw new Error('Requested Shell Edge Bridge endpoints are unavailable');
          }
          factory.startCurvature = Continuity[args.startContinuity];
          factory.endCurvature = Continuity[args.endContinuity];
          factory.lockDistances = true;
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["BridgeEdgeFactory", "BridgeEdgeCommand", "ContinuityType"], [{
      first,
      second,
      firstPosition: toMeters(resolved[0].vertex.positionMm),
      secondPosition: toMeters(resolved[1].vertex.positionMm),
      startContinuity,
      endContinuity
    }]);
    return await this.state();
  }
  async bridgeCurveVertices(first, second, startContinuity, endContinuity, revision) {
    const state = await this.assertRevision(revision);
    if (first.bodyId === second.bodyId && first.vertexId === second.vertexId) {
      throw new Error("Curve Vertex Bridge endpoint references must be different");
    }
    const bodies = new Map(state.bodies.map((body) => [body.id, body]));
    const references = [first, second];
    const missingBodies = references.filter((reference) => !bodies.has(reference.bodyId));
    if (missingBodies.length > 0) {
      throw new Error(`Unknown current Curve Vertex Bridge body IDs: ${missingBodies.map((reference) => reference.bodyId).join(", ")}`);
    }
    const invalidBodies = references.filter((reference) => bodies.get(reference.bodyId).type !== "Wire");
    if (invalidBodies.length > 0) {
      throw new Error(`Curve Vertex Bridge requires current Wire bodies: ${invalidBodies.map((reference) => reference.bodyId).join(", ")}`);
    }
    const inventory = await this.listCurveVertices();
    if (inventory.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${inventory.revision}`);
    }
    const resolved = references.map((reference) => {
      const vertex = inventory.vertices.find((candidate) => candidate.bodyId === reference.bodyId && candidate.vertexId === reference.vertexId);
      if (!vertex) {
        throw new Error(`Stale or unknown Curve Vertex Bridge vertex: ${reference.bodyId}:${reference.vertexId}`);
      }
      if (!vertex.endpoint) {
        throw new Error(`Curve Vertex Bridge requires an open Wire endpoint: ${reference.bodyId}:${reference.vertexId}`);
      }
      return vertex;
    });
    const delta = subtract(resolved[1].positionMm, resolved[0].positionMm);
    if (dot(delta, delta) <= 1e-18) throw new Error("Curve Vertex Bridge endpoints must be distinct");
    await this.runtime.mutate(nativeFunction`async function (Factory, Command, Continuity, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      const vertex = reference => {
        const wire = find(reference.bodyId);
        if (wire?.constructor?.name !== 'Wire') throw new Error('Curve Vertex Bridge source is no longer a Wire');
        for (const candidate of Array.from(wire.vertices ?? [])) {
          const model = nativeApi.db.lookupTopologyItem(candidate);
          if (Number(model?.Id?.()) === reference.vertexId) return nativeApi.bridgeVertex(wire, candidate);
        }
        throw new Error('Stale or unknown Curve Vertex Bridge vertex: ' + reference.bodyId + ':' + reference.vertexId);
      };
      const matches = (position, expected) => position &&
        (position.x - expected[0]) ** 2 +
        (position.y - expected[1]) ** 2 +
        (position.z - expected[2]) ** 2 <= 1e-18;
      editor.selection.selected.removeAll();
      let failure;
      const command = new Command(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          nativeApi.initializeBridge(factory, vertex(args.first), vertex(args.second), 'vertex');
          if (!matches(factory.startPosition, args.firstPosition) || !matches(factory.endPosition, args.secondPosition)) {
            throw new Error('Requested Curve Vertex Bridge endpoints are unavailable');
          }
          factory.startCurvature = Continuity[args.startContinuity];
          factory.endCurvature = Continuity[args.endContinuity];
          factory.lockDistances = true;
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["BridgeVertexFactory", "BridgeVertexCommand", "ContinuityType"], [{
      first,
      second,
      firstPosition: toMeters(resolved[0].positionMm),
      secondPosition: toMeters(resolved[1].positionMm),
      startContinuity,
      endContinuity
    }]);
    return await this.state();
  }
  async createEllipse(centerMm, majorRadiusMm, minorRadiusMm, revision, normal = [0, 0, 1], xDirection = [1, 0, 0], plane, angleDegrees = 0) {
    if (!Number.isFinite(majorRadiusMm) || majorRadiusMm <= 0) throw new Error("Ellipse major radius must be positive");
    if (!Number.isFinite(minorRadiusMm) || minorRadiusMm <= 0) throw new Error("Ellipse minor radius must be positive");
    if (minorRadiusMm > majorRadiusMm) throw new Error("Ellipse minor radius must not exceed its major radius");
    if (!Number.isFinite(angleDegrees)) throw new Error("Ellipse angle must be finite");
    let worldCenter;
    let baseX;
    let baseY;
    let worldNormal;
    if (plane) {
      if (centerMm.length !== 2) throw new Error("Plane-local ellipse centers must contain two coordinates");
      const resolvedPlane = await this.resolveCurrentPlane(plane, revision);
      worldCenter = localPointToWorld(resolvedPlane, centerMm);
      baseX = resolvedPlane.xDirection;
      baseY = resolvedPlane.yDirection;
      worldNormal = resolvedPlane.normal;
    } else {
      if (centerMm.length !== 3) throw new Error("World-space ellipse centers must contain three coordinates");
      if (revision) await this.assertRevision(revision);
      const frame = frameFromOriginNormalX(centerMm, normal, xDirection);
      worldCenter = frame.originMm;
      baseX = frame.xDirection;
      baseY = frame.yDirection;
      worldNormal = frame.normal;
    }
    const radians = degreesToRadians(angleDegrees);
    const majorDirection = add(scale(baseX, Math.cos(radians)), scale(baseY, Math.sin(radians)));
    const minorDirection = add(scale(baseY, Math.cos(radians)), scale(baseX, -Math.sin(radians)));
    const majorPoint = add(worldCenter, scale(majorDirection, majorRadiusMm));
    const minorPoint = add(worldCenter, scale(minorDirection, minorRadiusMm));
    await this.runtime.mutate(`async function (Factory, Vector, Quaternion, args) {
      ${commandStart("EllipseCommand")}
      factory.isKnife = false;
      factory.center.fromArray(args.center);
      factory.orientation.copy(new Quaternion().setFromUnitVectors(new Vector(0, 0, 1), new Vector(...args.normal).normalize()));
      factory.point1.fromArray(args.majorPoint);
      factory.point2.fromArray(args.minorPoint);
      ${commandEnd}
    }`, ["KnifeEllipseFactory", "Vector3", "Quaternion"], [{
      center: toMeters(worldCenter),
      majorPoint: toMeters(majorPoint),
      minorPoint: toMeters(minorPoint),
      normal: worldNormal
    }]);
    return await this.state();
  }
  async createRegularPolygon(centerMm, radiusMm, radiusMode, vertexCount, revision, normal = [0, 0, 1], xDirection = [1, 0, 0], plane, angleDegrees = 0) {
    if (!Number.isFinite(radiusMm) || radiusMm <= 0) throw new Error("Polygon radius must be positive");
    if (!Number.isInteger(vertexCount) || vertexCount < 3 || vertexCount > 256) throw new Error("Polygon vertex count must be an integer from 3 to 256");
    if (radiusMode !== "circumradius" && radiusMode !== "inradius") throw new Error(`Unsupported polygon radius mode: ${String(radiusMode)}`);
    if (!Number.isFinite(angleDegrees)) throw new Error("Polygon angle must be finite");
    let worldCenter;
    let baseX;
    let baseY;
    let worldNormal;
    if (plane) {
      if (centerMm.length !== 2) throw new Error("Plane-local polygon centers must contain two coordinates");
      const resolvedPlane = await this.resolveCurrentPlane(plane, revision);
      worldCenter = localPointToWorld(resolvedPlane, centerMm);
      baseX = resolvedPlane.xDirection;
      baseY = resolvedPlane.yDirection;
      worldNormal = resolvedPlane.normal;
    } else {
      if (centerMm.length !== 3) throw new Error("World-space polygon centers must contain three coordinates");
      if (revision) await this.assertRevision(revision);
      const frame = frameFromOriginNormalX(centerMm, normal, xDirection);
      worldCenter = frame.originMm;
      baseX = frame.xDirection;
      baseY = frame.yDirection;
      worldNormal = frame.normal;
    }
    const radians = degreesToRadians(angleDegrees);
    const radialDirection = add(scale(baseX, Math.cos(radians)), scale(baseY, Math.sin(radians)));
    const point = add(worldCenter, scale(radialDirection, radiusMm));
    await this.runtime.mutate(`async function (Factory, Vector, Quaternion, args) {
      ${commandStart("PolygonCommand")}
      factory.isKnife = false;
      factory.center.fromArray(args.center);
      factory.orientation.copy(new Quaternion().setFromUnitVectors(new Vector(0, 0, 1), new Vector(...args.normal).normalize()));
      factory.circumscribedOrInscribed = args.radiusMode === 'circumradius' ? 'inscribed' : 'circumscribed';
      factory.point.fromArray(args.point);
      factory.vertexCount = args.vertexCount;
      ${commandEnd}
    }`, ["KnifePolygonFactory", "Vector3", "Quaternion"], [{
      center: toMeters(worldCenter),
      point: toMeters(point),
      normal: worldNormal,
      radiusMode,
      vertexCount
    }]);
    return await this.state();
  }
  async createRectangle(centerMm, widthMm, heightMm, revision, normal = [0, 0, 1], xDirection = [1, 0, 0], plane, angleDegrees = 0) {
    if (!Number.isFinite(widthMm) || widthMm <= 0) throw new Error("Rectangle width must be positive");
    if (!Number.isFinite(heightMm) || heightMm <= 0) throw new Error("Rectangle height must be positive");
    const radians = degreesToRadians(angleDegrees);
    let worldCenter;
    let baseX;
    let baseY;
    if (plane) {
      if (centerMm.length !== 2) throw new Error("Plane-local rectangle centers must contain two coordinates");
      const resolvedPlane = await this.resolveCurrentPlane(plane, revision);
      worldCenter = localPointToWorld(resolvedPlane, centerMm);
      baseX = resolvedPlane.xDirection;
      baseY = resolvedPlane.yDirection;
    } else {
      if (centerMm.length !== 3) throw new Error("World-space rectangle centers must contain three coordinates");
      if (revision) await this.assertRevision(revision);
      const frame = frameFromOriginNormalX(centerMm, normal, xDirection);
      worldCenter = frame.originMm;
      baseX = frame.xDirection;
      baseY = frame.yDirection;
    }
    const cosine = Math.cos(radians);
    const sine = Math.sin(radians);
    const rectangleX = add(scale(baseX, cosine), scale(baseY, sine));
    const rectangleY = add(scale(baseY, cosine), scale(baseX, -sine));
    const halfWidth = scale(rectangleX, widthMm / 2);
    const halfHeight = scale(rectangleY, heightMm / 2);
    const p1 = subtract(subtract(worldCenter, halfWidth), halfHeight);
    const p2 = add(subtract(worldCenter, halfHeight), halfWidth);
    const p3 = add(add(worldCenter, halfWidth), halfHeight);
    await this.runtime.mutate(`async function (Factory, Vector, args) {
      ${commandStart("ThreePointRectangleCommand")}
      factory.p1 = new Vector(...args.p1);
      factory.p2 = new Vector(...args.p2);
      factory.p3 = new Vector(...args.p3);
      ${commandEnd}
    }`, ["ThreePointRectangleFactory", "Vector3"], [{ p1: toMeters(p1), p2: toMeters(p2), p3: toMeters(p3) }]);
    return await this.state();
  }
  async createText(input) {
    if (input.text.trim().length === 0) throw new Error("Text must be nonempty");
    if (!Number.isFinite(input.fontSizeMm) || input.fontSizeMm <= 0) throw new Error("Text font size must be positive");
    const font = input.font ?? "inter";
    if (font !== "inter") throw new Error(`Unsupported Plasticity text font: ${font}`);
    const radians = degreesToRadians(input.angleDegrees ?? 0);
    let worldOrigin;
    let baseX;
    let baseY;
    let planeNormal;
    if (input.plane) {
      if (input.originMm.length !== 2) throw new Error("Plane-local text origins must contain two coordinates");
      const resolvedPlane = await this.resolveCurrentPlane(input.plane, input.revision);
      worldOrigin = localPointToWorld(resolvedPlane, input.originMm);
      baseX = resolvedPlane.xDirection;
      baseY = resolvedPlane.yDirection;
      planeNormal = resolvedPlane.normal;
    } else {
      if (input.originMm.length !== 3) throw new Error("World-space text origins must contain three coordinates");
      if (input.revision) await this.assertRevision(input.revision);
      const frame = frameFromOriginNormalX(input.originMm, input.normal ?? [0, 0, 1], input.xDirection ?? [1, 0, 0]);
      worldOrigin = frame.originMm;
      baseX = frame.xDirection;
      baseY = frame.yDirection;
      planeNormal = frame.normal;
    }
    const cosine = Math.cos(radians);
    const sine = Math.sin(radians);
    const textX = add(scale(baseX, cosine), scale(baseY, sine));
    const textY = add(scale(baseY, cosine), scale(baseX, -sine));
    const rotate = !vectorsNear(textX, [1, 0, 0]) || !vectorsNear(textY, [0, 1, 0]) || !vectorsNear(planeNormal, [0, 0, 1]);
    const move = Math.hypot(...worldOrigin) > 1e-12;
    await this.runtime.mutate(nativeFunction`async function (TextFactory, RotateFactory, MoveFactory, Vector, Matrix, Quaternion, args) {
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new this.commands.CurveCommand(this);
      command.remember = false;
      command.execute = async function () {
        try {
          const text = new TextFactory(editor).resource(this);
          text.text = args.text;
          text.font = args.font;
          text.size = args.size;
          let views = await text.commit();
          views = Array.isArray(views) ? views : [views];
          if (args.rotate) {
            const rotate = new RotateFactory(editor).resource(this);
            rotate.items = views;
            rotate.pivot.fromArray([0, 0, 0]);
            rotate.rotation.copy(new Quaternion().setFromRotationMatrix(
              new Matrix().makeBasis(new Vector(...args.x), new Vector(...args.y), new Vector(...args.z)),
            ));
            const rotated = await rotate.commit();
            views = Array.isArray(rotated) ? rotated : [rotated];
          }
          if (args.move) {
            const move = new MoveFactory(editor).resource(this);
            move.items = views;
            move.move.fromArray(args.origin);
            const moved = await move.commit();
            views = Array.isArray(moved) ? moved : [moved];
          }
          if (args.name) views.forEach((view, index) => nativeApi.db.nodes.setName(
            nativeApi.db.nodes.item2key(view),
            views.length === 1 ? args.name : args.name + ' ' + (index + 1),
          ));
          return views;
        } catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["TextFactory", "RotateItemAndEmptyFactory", "MoveItemAndEmptyFactory", "Vector3", "Matrix4", "Quaternion"], [{
      text: input.text,
      font,
      size: millimetersToMeters(input.fontSizeMm),
      origin: toMeters(worldOrigin),
      x: textX,
      y: textY,
      z: planeNormal,
      rotate,
      move,
      name: input.name ?? null
    }]);
    return await this.state();
  }
  async move(ids, deltaMm, revision) {
    await this.assertRevision(revision);
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${findView}
      ${commandStart("MoveItemCommand")}
      factory.items = args.ids.map(find);
      factory.move.fromArray(args.delta);
      ${commandEndPreservingMeasurementNames}
    }`, ["MoveItemAndEmptyFactory"], [{ ids, delta: toMeters(deltaMm) }]);
    return await this.state();
  }
  async rotate(ids, pivotMm, axis, degrees, revision) {
    await this.assertRevision(revision);
    await this.runtime.mutate(nativeFunction`async function (Factory, Vector, Quaternion, args) {
      ${findView}
      ${commandStart("RotateItemCommand")}
      factory.items = args.ids.map(find);
      factory.pivot.fromArray(args.pivot);
      factory.rotation.copy(new Quaternion().setFromAxisAngle(new Vector(...args.axis).normalize(), args.radians));
      ${commandEndPreservingMeasurementNames}
    }`, ["RotateItemAndEmptyFactory", "Vector3", "Quaternion"], [{ ids, pivot: toMeters(pivotMm), axis, radians: degreesToRadians(degrees) }]);
    return await this.state();
  }
  async rotateBodiesByXyz(ids, pivotMm, rotationDeg, revision) {
    const state = await this.assertRevision(revision);
    if (ids.length === 0 || new Set(ids).size !== ids.length) throw new Error("At least one unique body ID is required for print orientation");
    for (const id of ids) {
      const body = state.bodies.find((candidate) => candidate.id === id);
      if (!body || body.type !== "Solid" || !body.boundsMm) throw new Error(`Print orientation requires a current bounded native Solid: ${id}`);
    }
    const quaternion = quaternionFromXyzDegrees(rotationDeg);
    if (Math.hypot(quaternion[0], quaternion[1], quaternion[2]) < 1e-12) throw new Error("Print orientation is zero; no CAD mutation is required");
    await this.runtime.mutate(nativeFunction`async function (Factory, Vector, Quaternion, args) {
      ${findView}
      ${commandStart("RotateItemCommand")}
      factory.items = args.ids.map(find);
      factory.pivot.fromArray(args.pivot);
      factory.rotation.set(args.quaternion[0], args.quaternion[1], args.quaternion[2], args.quaternion[3]);
      ${commandEndPreservingMeasurementNames}
    }`, ["RotateItemAndEmptyFactory", "Vector3", "Quaternion"], [{ ids, pivot: toMeters(pivotMm), quaternion }]);
    return await this.state();
  }
  async scale(ids, pivotMm, factors, revision) {
    await this.assertRevision(revision);
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${findView}
      ${commandStart("ScaleItemCommand")}
      factory.items = args.ids.map(find);
      factory.pivot.fromArray(args.pivot);
      factory.scale.fromArray(args.factors);
      ${commandEndPreservingMeasurementNames}
    }`, ["ProjectingScaleItemAndEmptyFactory"], [{ ids, pivot: toMeters(pivotMm), factors }]);
    return await this.state();
  }
  async setBlockDimensions(id, widthMm, lengthMm, heightMm, revision) {
    const state = await this.state();
    if (state.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${state.revision}`);
    }
    const body = state.bodies.find((candidate) => candidate.id === id);
    if (body?.type !== "Solid") throw new Error(`Block dimension target must be one current Solid: ${id}`);
    for (const [name, value] of [["widthMm", widthMm], ["lengthMm", lengthMm], ["heightMm", heightMm]]) {
      if (!Number.isFinite(value) || value <= 0) throw new Error(`${name} must be a positive finite number`);
    }
    await this.runtime.mutate(nativeFunction`async function (Command, Factory, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      const view = find(args.id);
      this.selection.selected.removeAll();
      this.selection.selected.add(view);

      let collection = null;
      const base = Object.getPrototypeOf(Factory.prototype);
      const descriptor = Object.getOwnPropertyDescriptor(base, 'collection');
      if (!descriptor?.set) throw new Error('Plasticity block dimension collection is unavailable');
      const marker = '__PLASTICITY_MCP_DIMENSION_COLLECTION__';
      Object.defineProperty(base, 'collection', {
        ...descriptor,
        set(value) { collection = value; throw new Error(marker); },
      });
      const probe = new Command(editor);
      try {
        await probe.execute();
      } catch (error) {
        if (String(error?.message ?? error) !== marker) throw error;
      } finally {
        Object.defineProperty(base, 'collection', descriptor);
        try { probe.cancel(); } catch {}
      }
      if (!collection?.HasBlock?.()) throw new Error('Selected Solid is not recognized by Plasticity as a dimensionable block');

      let failure;
      const command = new this.commands.GroupSelectedCommand(this);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.collection = collection;
          factory.width = args.width;
          factory.length = args.length;
          factory.height = args.height;
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["DimensionBlockCommand", "DimensionBlockFactory"], [{
      id,
      width: millimetersToMeters(widthMm),
      length: millimetersToMeters(lengthMm),
      height: millimetersToMeters(heightMm)
    }]);
    return await this.state();
  }
  async setRadiusDimension(face, radiusMm, revision) {
    const state = await this.state();
    if (state.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${state.revision}`);
    }
    const currentFace = state.bodies.find((body) => body.id === face.bodyId)?.faces.find((candidate) => candidate.id === face.faceId);
    if (currentFace?.surfaceType !== "Cylinder" || currentFace.radiusMm === null) {
      throw new Error(`Radius dimension target must be one current cylindrical face: ${face.bodyId}:${face.faceId}`);
    }
    if (!Number.isFinite(radiusMm) || radiusMm <= 0) throw new Error("radiusMm must be a positive finite number");
    await this.runtime.mutate(nativeFunction`async function (Command, Factory, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      const view = find(args.face.bodyId);
      const index = view.high.faces.versionIds.indexOf(args.face.faceId);
      if (index < 0) throw new Error('Stale or unknown face: ' + args.face.faceId);
      this.selection.selected.removeAll();
      nativeApi.selection.addFace(view.high.faces.get(index));

      let collection = null;
      const base = Object.getPrototypeOf(Factory.prototype);
      const descriptor = Object.getOwnPropertyDescriptor(base, 'collection');
      if (!descriptor?.set) throw new Error('Plasticity radius dimension collection is unavailable');
      const marker = '__PLASTICITY_MCP_DIMENSION_COLLECTION__';
      Object.defineProperty(base, 'collection', {
        ...descriptor,
        set(value) { collection = value; throw new Error(marker); },
      });
      const probe = new Command(editor);
      try {
        await probe.execute();
      } catch (error) {
        if (String(error?.message ?? error) !== marker) throw error;
      } finally {
        Object.defineProperty(base, 'collection', descriptor);
        try { probe.cancel(); } catch {}
      }
      if (!collection?.HasRadius?.()) throw new Error('Selected face is not recognized by Plasticity as radius-dimensionable');

      let failure;
      const command = new this.commands.GroupSelectedCommand(this);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.collection = collection;
          factory.radius = args.radius;
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["DimensionRadiusCommand", "DimensionRadiusFactory"], [{
      face,
      radius: millimetersToMeters(radiusMm)
    }]);
    return await this.state();
  }
  async setRectangleDimensions(id, widthMm, lengthMm, revision) {
    const state = await this.state();
    if (state.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${state.revision}`);
    }
    const body = state.bodies.find((candidate) => candidate.id === id);
    if (body?.type !== "Wire" || !state.regions.some((region) => region.sketchWireIds.includes(id))) {
      throw new Error(`Rectangle dimension target must be one current closed planar Wire: ${id}`);
    }
    for (const [name, value] of [["widthMm", widthMm], ["lengthMm", lengthMm]]) {
      if (!Number.isFinite(value) || value <= 0) throw new Error(`${name} must be a positive finite number`);
    }
    await this.runtime.mutate(nativeFunction`async function (Command, Factory, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      const view = find(args.id);
      this.selection.selected.removeAll();
      this.selection.selected.add(view);

      let collection = null;
      const base = Object.getPrototypeOf(Factory.prototype);
      const descriptor = Object.getOwnPropertyDescriptor(base, 'collection');
      if (!descriptor?.set) throw new Error('Plasticity rectangle dimension collection is unavailable');
      const marker = '__PLASTICITY_MCP_DIMENSION_COLLECTION__';
      Object.defineProperty(base, 'collection', {
        ...descriptor,
        set(value) { collection = value; throw new Error(marker); },
      });
      const probe = new Command(editor);
      try {
        await probe.execute();
      } catch (error) {
        if (String(error?.message ?? error) !== marker) throw error;
      } finally {
        Object.defineProperty(base, 'collection', descriptor);
        try { probe.cancel(); } catch {}
      }
      if (!collection?.HasRectangle?.()) throw new Error('Selected Wire is not recognized by Plasticity as a dimensionable rectangle');

      let failure;
      const command = new this.commands.GroupSelectedCommand(this);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.collection = collection;
          factory.width = args.width;
          factory.length = args.length;
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["DimensionRectangleCommand", "DimensionRectangleFactory"], [{
      id,
      width: millimetersToMeters(widthMm),
      length: millimetersToMeters(lengthMm)
    }]);
    return await this.state();
  }
  async boolean(targetIds, toolIds, operation, keepTools, revision) {
    await this.assertRevision(revision);
    if (targetIds.some((id) => toolIds.includes(id))) throw new Error("Target and tool IDs must not overlap");
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${findView}
      ${commandStart("BooleanCommand")}
      factory.targets = args.targetIds.map(find);
      factory.tools = args.toolIds.map(find);
      factory.operationType = ({ union: 15903, difference: 15902, intersection: 15901 })[args.operation];
      factory.keepTools = args.keepTools;
      ${commandEnd}
    }`, ["BooleanFactory"], [{ targetIds, toolIds, operation, keepTools }]);
    return await this.state();
  }
  async cutWithFaces(targetIds, cutterFaces, revision) {
    const state = await this.state();
    if (state.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${state.revision}`);
    }
    if (targetIds.length === 0) throw new Error("At least one cut target is required");
    const uniqueTargetIds = [...new Set(targetIds)];
    if (uniqueTargetIds.length !== targetIds.length) throw new Error("Cut target IDs must be unique");
    if (cutterFaces.length === 0) throw new Error("At least one cutter face is required");
    const cutterKeys = cutterFaces.map((face) => `${face.bodyId}:${face.faceId}`);
    if (new Set(cutterKeys).size !== cutterKeys.length) throw new Error("Cutter face references must be unique");
    const cutterBodyIds = new Set(cutterFaces.map((face) => face.bodyId));
    if (uniqueTargetIds.some((id) => cutterBodyIds.has(id))) {
      throw new Error("Cut targets and cutter-face bodies must not overlap");
    }
    const invalidTargets = uniqueTargetIds.filter((id) => {
      const type = state.bodies.find((body) => body.id === id)?.type;
      return type !== "Solid" && type !== "Sheet";
    });
    if (invalidTargets.length > 0) {
      throw new Error(`Cut targets must be current Solid or Sheet bodies: ${invalidTargets.join(", ")}`);
    }
    const invalidCutters = cutterFaces.filter((reference) => {
      const body = state.bodies.find((candidate) => candidate.id === reference.bodyId);
      if (body?.type !== "Solid" && body?.type !== "Sheet") return true;
      return body.faces.find((face) => face.id === reference.faceId)?.planar !== true;
    });
    if (invalidCutters.length > 0) {
      throw new Error(`Cut requires current planar cutter faces: ${invalidCutters.map((face) => `${face.bodyId}:${face.faceId}`).join(", ")}`);
    }
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${findView}
      ${commandStart("CutCommand")}
      factory.shells = args.targetIds.map(find);
      factory.faces = args.cutterFaces.map(ref => {
        const view = find(ref.bodyId);
        const index = view.high.faces.versionIds.indexOf(ref.faceId);
        if (index < 0) throw new Error('Stale or unknown cutter face: ' + ref.faceId);
        return view.high.faces.get(index);
      });
      ${commandEnd}
    }`, ["MultiCutFactory"], [{ targetIds: uniqueTargetIds, cutterFaces }]);
    return await this.state();
  }
  async listAppearanceMaterials() {
    const state = await this.state();
    return {
      documentToken: state.documentToken,
      revision: state.revision,
      materials: state.materials ?? [],
      assignments: state.bodies.map((body) => ({ bodyId: body.id, materialId: body.materialId ?? 0 }))
    };
  }
  async setAppearanceMaterial(ids, material, revision) {
    const state = await this.state();
    if (state.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${state.revision}`);
    }
    if (ids.length === 0) throw new Error("At least one body ID is required");
    const uniqueIds = [...new Set(ids)];
    if (uniqueIds.length !== ids.length) throw new Error("Appearance body IDs must be unique");
    const missing = uniqueIds.filter((id) => !state.bodies.some((body) => body.id === id));
    if (missing.length > 0) throw new Error(`Appearance requires current body IDs: ${missing.join(", ")}`);
    if ("materialId" in material) {
      if (!Number.isInteger(material.materialId) || material.materialId < 0) {
        throw new Error("Appearance material ID must be a nonnegative integer");
      }
      if (material.materialId !== 0 && !(state.materials ?? []).some((item) => item.id === material.materialId)) {
        throw new Error(`Unknown current appearance material: ${material.materialId}`);
      }
    } else {
      if (!material.name.trim()) throw new Error("Appearance material name is required");
      if (!/^#[0-9a-fA-F]{6}$/.test(material.colorHex)) throw new Error("Appearance color must be #RRGGBB");
      for (const [name, value] of [["roughness", material.roughness], ["metalness", material.metalness], ["opacity", material.opacity]]) {
        if (!Number.isFinite(value) || value < 0 || value > 1) throw new Error(`Appearance ${name} must be between 0 and 1`);
      }
    }
    await this.runtime.mutate(nativeFunction`async function (args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      const views = args.ids.map(find);
      this.selection.selected.removeAll();
      let failure;
      let ran = false;
      const command = new this.commands.GroupSelectedCommand(this);
      command.remember = false;
      command.execute = async function () {
        ran = true;
        try {
          let materialId = args.material.materialId;
          if (materialId === undefined) {
            const appearance = nativeApi.db.materials.default.clone();
            appearance.color.set(args.material.colorHex);
            appearance.roughness = args.material.roughness;
            appearance.metalness = args.material.metalness;
            appearance.opacity = args.material.opacity;
            appearance.transparent = args.material.opacity < 1;
            materialId = nativeApi.db.materials.add(args.material.name, appearance);
          } else if (materialId !== 0 && !nativeApi.db.materials.has(materialId)) {
            throw new Error('Appearance material ID is no longer current: ' + materialId);
          }
          // Public ID 0 means no assignment; native node state uses undefined.
          for (const view of views) nativeApi.db.nodes.setMaterial(nativeApi.db.nodes.item2key(view), materialId === 0 ? undefined : materialId);
        } catch (error) {
          failure = error;
          throw error;
        }
      };
      await this.exec(command);
      if (failure) throw failure;
      if (!ran) throw new Error('Appearance command did not execute');
    }`, [], [{ ids: uniqueIds, material }]);
    return await this.state();
  }
  async fillet(id, edgeIds, radiusMm, revision) {
    await this.assertRevision(revision);
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${findView}
      ${commandStart("FilletShellCommand")}
      const view = find(args.id);
      const edges = view.high.edges;
      factory.shell = view;
      factory.edges = args.edgeIds.map(id => {
        const index = edges.versionIds.indexOf(id);
        if (index < 0) throw new Error('Stale or unknown edge: ' + id);
        return edges.get(index);
      });
      factory.distance = args.radius;
      ${commandEnd}
    }`, ["FilletShellFactory"], [{ id, edgeIds, radius: millimetersToMeters(radiusMm) }]);
    return await this.state();
  }
  async chamfer(id, edgeIds, distanceMm, revision) {
    await this.assertRevision(revision);
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${findView}
      ${commandStart("FilletShellCommand")}
      const view = find(args.id);
      const edges = view.high.edges;
      factory.shell = view;
      factory.edges = args.edgeIds.map(id => {
        const index = edges.versionIds.indexOf(id);
        if (index < 0) throw new Error('Stale or unknown edge: ' + id);
        return edges.get(index);
      });
      factory.distance = args.distance;
      ${commandEnd}
    }`, ["FilletShellFactory"], [{ id, edgeIds, distance: -millimetersToMeters(distanceMm) }]);
    return await this.state();
  }
  async removeFillets(ids, revision) {
    const state = await this.state();
    if (state.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${state.revision}`);
    }
    if (ids.length === 0) throw new Error("At least one Solid or Sheet ID is required");
    const uniqueIds = [...new Set(ids)];
    if (uniqueIds.length !== ids.length) throw new Error("Shell body IDs must be unique");
    const invalid = uniqueIds.filter((id) => {
      const type = state.bodies.find((body) => body.id === id)?.type;
      return type !== "Solid" && type !== "Sheet";
    });
    if (invalid.length > 0) throw new Error(`Fillet removal requires current Solid or Sheet bodies: ${invalid.join(", ")}`);
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${findView}
      ${commandStart("RemoveFilletsFromShellCommand")}
      factory.shells = args.ids.map(find);
      factory.radius = 0;
      ${commandEnd}
    }`, ["RemoveFilletsFromShellFactory"], [{ ids: uniqueIds }]);
    return await this.state();
  }
  async refilletFaces(faces, deltaMm, revision) {
    const state = await this.state();
    if (state.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${state.revision}`);
    }
    if (faces.length === 0) throw new Error("At least one recognized fillet face is required");
    const keys = faces.map((face) => `${face.bodyId}:${face.faceId}`);
    if (new Set(keys).size !== keys.length) throw new Error("Fillet face references must be unique");
    if (!Number.isFinite(deltaMm) || deltaMm === 0) throw new Error("Refillet delta must be finite and nonzero");
    const selected = faces.map((reference) => state.bodies.find((body) => body.id === reference.bodyId)?.faces.find((face) => face.id === reference.faceId));
    const missing = faces.filter((_reference, index) => !selected[index]);
    if (missing.length > 0) {
      throw new Error(`Stale or unknown faces: ${missing.map((face) => `${face.bodyId}:${face.faceId}`).join(", ")}`);
    }
    const unrecognized = faces.filter((_reference, index) => selected[index].blendRadiusMm === null);
    if (unrecognized.length > 0) {
      throw new Error(`Refillet requires recognized fillet faces: ${unrecognized.map((face) => `${face.bodyId}:${face.faceId}`).join(", ")}`);
    }
    const nonpositive = faces.filter((_reference, index) => selected[index].blendRadiusMm + deltaMm <= 0);
    if (nonpositive.length > 0) throw new Error("Refillet delta must leave every selected face with a positive radius");
    await this.runtime.mutate(nativeFunction`async function (Command, Factory, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(this);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          const shells = new Set(args.faces.map(ref => find(ref.bodyId)));
          factory.shells = Array.from(shells);
          factory.faces = args.faces.map(ref => {
            const view = find(ref.bodyId);
            const index = view.high.faces.versionIds.indexOf(ref.faceId);
            if (index < 0) throw new Error('Stale or unknown fillet face: ' + ref.faceId);
            return view.high.faces.get(index);
          });
          factory.distance = args.distance;
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["RefilletFaceCommand", "RefilletFaceFactory"], [{ faces, distance: millimetersToMeters(deltaMm) }]);
    return await this.state();
  }
  async extrudeFaces(id, faceIds, distanceMm, revision) {
    await this.assertRevision(revision);
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${findView}
      ${commandStart("ExtrudeCommand")}
      const view = find(args.id);
      const faces = view.high.faces;
      factory.faces = args.faceIds.map(id => {
        const index = faces.versionIds.indexOf(id);
        if (index < 0) throw new Error('Stale or unknown face: ' + id);
        return faces.get(index);
      });
      factory.distance1 = args.distance;
      ${commandEnd}
    }`, ["ExtrudeFactory"], [{ id, faceIds, distance: millimetersToMeters(distanceMm) }]);
    return await this.state();
  }
  async extrudeProfile(id, distanceMm, revision) {
    await this.assertRevision(revision);
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${findView}
      ${commandStart("ExtrudeCommand")}
      const view = find(args.id);
      if (view.constructor.name !== 'Wire') throw new Error('Profile must be a Wire');
      const profileItem = Array.from(nativeApi.geo.geometryModel.values()).find(item => item.view === view);
      if (!profileItem?.model?.IsClosed?.()) throw new Error('Profile must be a closed Wire');
      let basis;
      try { basis = editor.curves.lookup(view); } catch { throw new Error('Profile is not planar'); }
      const sketchEntry = Array.from(editor.curves.read.sketch2basis ?? [])
        .find(([, candidateBasis]) => candidateBasis === basis);
      const sketchId = Number(sketchEntry?.[0]);
      if (!Number.isInteger(sketchId)) throw new Error('Profile sketch is unavailable');
      const regions = [];
      for (const [versionId, item] of nativeApi.geo.geometryModel) {
        if (!nativeApi.geo.automatics.has(versionId) || item.view?.constructor?.name !== 'SketchIsland') continue;
        let candidateSketchId;
        try { candidateSketchId = Number(editor.sketches.getSketchId(item.view)); } catch { continue; }
        if (candidateSketchId !== sketchId) continue;
        for (let index = 0; index < (item.view.regions?.length ?? 0); index += 1) {
          const region = item.view.regions.get(index);
          if (region) regions.push(region);
        }
      }
      if (regions.length === 0) throw new Error('Profile is open or has no native region');
      if (regions.length > 1) throw new Error('Profile is ambiguous; use plasticity_list_regions and plasticity_extrude_regions');
      factory.regions = regions;
      factory.distance1 = args.distance;
      ${commandEnd}
    }`, ["ExtrudeFactory"], [{ id, distance: millimetersToMeters(distanceMm) }]);
    return await this.state();
  }
  async extrudeRegions(regionIds, distanceMm, revision) {
    await this.assertRevision(revision);
    if (regionIds.length === 0) throw new Error("At least one Region ID is required");
    const uniqueIds = [...new Set(regionIds)];
    if (uniqueIds.length !== regionIds.length) throw new Error("Region IDs must be unique");
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${commandStart("ExtrudeCommand")}
      const wanted = new Set(args.regionIds);
      const regions = [];
      for (const [versionId, item] of nativeApi.geo.geometryModel) {
        if (!nativeApi.geo.automatics.has(versionId) || item.view?.constructor?.name !== 'SketchIsland') continue;
        for (let index = 0; index < (item.view.regions?.length ?? 0); index += 1) {
          const region = item.view.regions.get(index);
          if (region && wanted.has(String(region.versionId))) regions.push(region);
        }
      }
      const found = new Set(regions.map(region => String(region.versionId)));
      const missing = args.regionIds.filter(id => !found.has(id));
      if (missing.length > 0) throw new Error('Stale or unknown regions: ' + missing.join(', '));
      factory.regions = regions;
      factory.distance1 = args.distance;
      ${commandEnd}
    }`, ["ExtrudeFactory"], [{ regionIds: uniqueIds, distance: millimetersToMeters(distanceMm) }]);
    return await this.state();
  }
  async offsetPlanarCurves(ids, distanceMm, revision) {
    await this.assertRevision(revision);
    if (!Number.isFinite(distanceMm) || distanceMm === 0) throw new Error("Planar curve offset distance must be nonzero");
    const uniqueIds = [...new Set(ids)];
    if (uniqueIds.length === 0) throw new Error("At least one Wire ID is required");
    if (uniqueIds.length !== ids.length) throw new Error("Wire IDs must be unique");
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      const findWire = id => {
        for (const [versionId, item] of nativeApi.geo.geometryModel) {
          if (nativeApi.db.lookupStableId(versionId) !== id) continue;
          if (item.view?.constructor?.name !== 'Wire') throw new Error('Planar curve offset requires Wire bodies');
          return item.view;
        }
        throw new Error('Unknown Wire ID: ' + id);
      };
      ${commandStart("OffsetPlanarCurveCommand")}
      factory.curves = args.ids.map(findWire);
      factory.distance1 = args.distance;
      ${commandEnd}
    }`, ["OffsetPlanarCurvesFactory"], [{ ids: uniqueIds, distance: millimetersToMeters(distanceMm) }]);
    return await this.state();
  }
  async createSlotProfiles(ids, widthMm, revision) {
    const state = await this.assertRevision(revision);
    if (!Number.isFinite(widthMm) || widthMm <= 0) throw new Error("Slot profile width must be positive");
    if (ids.length === 0) throw new Error("At least one Wire ID is required");
    const uniqueIds = [...new Set(ids)];
    if (uniqueIds.length !== ids.length) throw new Error("Wire IDs must be unique");
    const invalid = uniqueIds.filter((id) => state.bodies.find((body) => body.id === id)?.type !== "Wire");
    if (invalid.length > 0) throw new Error(`Slot profiles require current Wire bodies: ${invalid.join(", ")}`);
    await this.runtime.mutate(nativeFunction`async function (Factory, Command, args) {
      ${findView}
      const wires = args.ids.map(id => {
        const view = find(id);
        if (view?.constructor?.name !== 'Wire') throw new Error('Slot profile source is no longer a Wire: ' + id);
        return view;
      });
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(this);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.curves = wires;
          factory.width = args.width;
          return await factory.commit();
        } catch (error) {
          failure = error;
          throw error;
        }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["SlotFactory", "SlotCommand"], [{ ids: uniqueIds, width: millimetersToMeters(widthMm) }]);
    return await this.state();
  }
  async offsetRegions(regionIds, offsetsMm, individual, revision) {
    const state = await this.state();
    if (state.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${state.revision}`);
    }
    if (regionIds.length === 0) throw new Error("At least one Region ID is required");
    const uniqueRegionIds = [...new Set(regionIds)];
    if (uniqueRegionIds.length !== regionIds.length) throw new Error("Region IDs must be unique");
    if (offsetsMm.length < 1 || offsetsMm.length > 2) throw new Error("Region offset requires one or two distances");
    if (offsetsMm.some((value) => !Number.isFinite(value) || value === 0)) throw new Error("Region offset distances must be finite and nonzero");
    if (new Set(offsetsMm).size !== offsetsMm.length) throw new Error("Region offset distances must be unique");
    const selected = uniqueRegionIds.map((id) => state.regions.find((region) => region.id === id));
    const missing = uniqueRegionIds.filter((_id, index) => !selected[index]);
    if (missing.length > 0) throw new Error(`Stale or unknown regions: ${missing.join(", ")}`);
    const islandVersionIds = new Set(selected.map((region) => region.islandVersionId));
    if (islandVersionIds.size !== 1) throw new Error("Region offsets must belong to the same sketch island");
    const islandVersionId = selected[0].islandVersionId;
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${commandStart("OffsetRegionCommand")}
      const island = nativeApi.geo.geometryModel.get(args.islandVersionId);
      if (!island || island.view?.constructor?.name !== 'SketchIsland') throw new Error('Stale or unknown Region sketch');
      const wanted = new Set(args.regionIds);
      const regions = [];
      for (let index = 0; index < (island.view.regions?.length ?? 0); index += 1) {
        const region = island.view.regions.get(index);
        if (region && wanted.has(String(region.versionId))) regions.push(region);
      }
      const found = new Set(regions.map(region => String(region.versionId)));
      const missing = args.regionIds.filter(id => !found.has(id));
      if (missing.length > 0) throw new Error('Stale or unknown regions: ' + missing.join(', '));
      factory.sketch = island.view;
      factory.regions = regions;
      factory.distance1 = args.distance1;
      factory.distance2 = args.distance2;
      factory.isIndividual = args.individual;
      ${commandEnd}
    }`, ["OffsetRegionFactory"], [{
      regionIds: uniqueRegionIds,
      islandVersionId,
      distance1: millimetersToMeters(offsetsMm[0]),
      distance2: offsetsMm[1] === void 0 ? 0 : millimetersToMeters(offsetsMm[1]),
      individual
    }]);
    return await this.state();
  }
  async trimCurveFragments(fragmentIds, revision) {
    await this.assertRevision(revision);
    if (fragmentIds.length === 0) throw new Error("At least one curve fragment ID is required");
    const uniqueIds = [...new Set(fragmentIds)];
    if (uniqueIds.length !== fragmentIds.length) throw new Error("Curve fragment IDs must be unique");
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${commandStart("TrimCommand")}
      const wanted = new Set(args.fragmentIds);
      const selected = [];
      for (const info of editor.fragments.read.modelId2info.values()) {
        const fragmentItem = nativeApi.geo.geometryModel.get(info.fragmentViewId);
        if (!fragmentItem) continue;
        for (const segment of Array.from(fragmentItem.view?.segments ?? [])) {
          if (wanted.has(String(segment.versionId))) selected.push(segment);
        }
      }
      const found = new Set(selected.map(segment => String(segment.versionId)));
      const missing = args.fragmentIds.filter(id => !found.has(id));
      if (missing.length > 0) throw new Error('Stale or unknown curve fragments: ' + missing.join(', '));
      factory.segments = selected;
      ${commandEnd}
    }`, ["TrimFactory"], [{ fragmentIds: uniqueIds }]);
    return await this.state();
  }
  async extendCurveEndpoints(endpointIds, distanceMm, revision) {
    await this.assertRevision(revision);
    if (!Number.isFinite(distanceMm) || distanceMm <= 0) throw new Error("Curve extension distance must be positive");
    if (endpointIds.length === 0) throw new Error("At least one curve endpoint ID is required");
    const uniqueIds = [...new Set(endpointIds)];
    if (uniqueIds.length !== endpointIds.length) throw new Error("Curve endpoint IDs must be unique");
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${commandStart("ExtendCurveCommand")}
      const wanted = new Set(args.endpointIds);
      const selected = [];
      for (const [, item] of nativeApi.geo.geometryModel) {
        if (item.view?.constructor?.name !== 'Wire') continue;
        for (const vertex of Array.from(item.view.vertices ?? [])) {
          if (!wanted.has(String(vertex.versionId))) continue;
          const model = nativeApi.db.lookupTopologyItem(vertex);
          if (!model.IsSpur()) throw new Error('Curve extension requires open Wire endpoints');
          selected.push(vertex);
        }
      }
      const found = new Set(selected.map(vertex => String(vertex.versionId)));
      const missing = args.endpointIds.filter(id => !found.has(id));
      if (missing.length > 0) throw new Error('Stale or unknown curve endpoints: ' + missing.join(', '));
      factory.vertices = selected;
      factory.distance = args.distance;
      ${commandEnd}
    }`, ["MultiExtendVertexFactory"], [{ endpointIds: uniqueIds, distance: millimetersToMeters(distanceMm) }]);
    return await this.state();
  }
  async convertCurveVerticesToControlPoints(vertices, revision) {
    const state = await this.assertRevision(revision);
    if (vertices.length === 0) throw new Error("At least one curve vertex is required");
    const keys = vertices.map(({ bodyId, vertexId }) => `${bodyId}:${vertexId}`);
    if (new Set(keys).size !== keys.length) throw new Error("Curve vertex references must be unique");
    const invalidBodies = [...new Set(vertices.map(({ bodyId }) => bodyId))].filter((bodyId) => state.bodies.find((body) => body.id === bodyId)?.type !== "Wire");
    if (invalidBodies.length > 0) {
      throw new Error(`Curve vertex conversion requires current Wire bodies: ${invalidBodies.join(", ")}`);
    }
    const listed = await this.listCurveVertices();
    if (listed.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${listed.revision}`);
    }
    const byKey = new Map(listed.vertices.map((vertex) => [vertex.id, vertex]));
    const missing = keys.filter((key) => !byKey.has(key));
    if (missing.length > 0) throw new Error(`Stale or unknown curve vertices: ${missing.join(", ")}`);
    const endpoints = keys.filter((key) => byKey.get(key)?.endpoint);
    if (endpoints.length > 0) {
      throw new Error(`Curve vertex conversion requires interior or closed Wire vertices: ${endpoints.join(", ")}`);
    }
    const invalidDegree = keys.filter((key) => byKey.get(key)?.adjacentEdgeEntityIds.length !== 2);
    if (invalidDegree.length > 0) {
      throw new Error(`Curve vertex conversion requires exactly two adjacent segments: ${invalidDegree.join(", ")}`);
    }
    await this.runtime.mutate(nativeFunction`async function (Factory, Command, args) {
      const editor = this;
      if (editor.executor.isBusy) throw new Error('Plasticity is busy');
      let failure;
      const command = new Command(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const wanted = new Set(args.vertices.map(reference => reference.bodyId + ':' + reference.vertexId));
          const selected = [];
          const found = new Set();
          for (const [versionId, item] of nativeApi.geo.geometryModel) {
            if (item.view?.constructor?.name !== 'Wire') continue;
            const bodyId = nativeApi.db.lookupStableId(versionId);
            if (!Number.isInteger(bodyId)) continue;
            for (const view of Array.from(item.view.vertices ?? [])) {
              const vertex = nativeApi.db.lookupTopologyItem(view);
              const key = bodyId + ':' + vertex.Id();
              if (!wanted.has(key)) continue;
              if (vertex.IsSpur()) throw new Error('Cannot convert endpoint vertex: ' + key);
              selected.push(view);
              found.add(key);
            }
          }
          const missing = Array.from(wanted).filter(key => !found.has(key));
          if (missing.length > 0) throw new Error('Stale or unknown curve vertices: ' + missing.join(', '));
          const factory = new Factory(editor).resource(this);
          factory.vertices = selected;
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["ConvertVertexFactory", "ConvertCommand"], [{ vertices }]);
    return await this.state();
  }
  async filletCurveVertices(vertices, radiusMm, revision) {
    await this.assertRevision(revision);
    if (!Number.isFinite(radiusMm) || radiusMm <= 0) throw new Error("Curve fillet radius must be positive");
    if (vertices.length === 0) throw new Error("At least one curve vertex is required");
    const keys = vertices.map(({ bodyId, vertexId }) => `${bodyId}:${vertexId}`);
    if (new Set(keys).size !== keys.length) throw new Error("Curve vertex references must be unique");
    const listed = await this.listCurveVertices();
    if (listed.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${listed.revision}`);
    }
    const byKey = new Map(listed.vertices.map((vertex) => [vertex.id, vertex]));
    const missing = keys.filter((key) => !byKey.has(key));
    if (missing.length > 0) throw new Error(`Stale or unknown curve vertices: ${missing.join(", ")}`);
    const endpoints = keys.filter((key) => byKey.get(key)?.endpoint);
    if (endpoints.length > 0) throw new Error(`Curve fillet requires interior or closed Wire vertices: ${endpoints.join(", ")}`);
    const invalidDegree = keys.filter((key) => byKey.get(key)?.adjacentEdgeEntityIds.length !== 2);
    if (invalidDegree.length > 0) throw new Error(`Curve fillet requires exactly two adjacent segments at every vertex: ${invalidDegree.join(", ")}`);
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      const host = this;
      const wanted = new Set(args.vertices.map(reference => reference.bodyId + ':' + reference.vertexId));
      const selected = [];
      const found = new Set();
      for (const [versionId, item] of nativeApi.geo.geometryModel) {
        if (item.view?.constructor?.name !== 'Wire') continue;
        const bodyId = nativeApi.db.lookupStableId(versionId);
        if (!Number.isInteger(bodyId)) continue;
        for (const view of Array.from(item.view.vertices ?? [])) {
          const vertex = nativeApi.db.lookupTopologyItem(view);
          const key = bodyId + ':' + vertex.Id();
          if (!wanted.has(key)) continue;
          selected.push(view);
          found.add(key);
        }
      }
      const missing = Array.from(wanted).filter(key => !found.has(key));
      if (missing.length > 0) throw new Error('Stale or unknown curve vertices: ' + missing.join(', '));
      ${commandStart("FilletVertexCommand")}
      factory.vertices = selected;
      factory.radius = args.radius;
      ${commandEnd}
    }`, ["FilletVertexFactory"], [{ vertices, radius: millimetersToMeters(radiusMm) }]);
    return await this.state();
  }
  async unjoinCurves(ids, revision) {
    const state = await this.state();
    if (state.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${state.revision}`);
    }
    if (ids.length === 0) throw new Error("At least one Wire ID is required");
    const uniqueIds = [...new Set(ids)];
    if (uniqueIds.length !== ids.length) throw new Error("Wire IDs must be unique");
    const invalid = uniqueIds.filter((id) => state.bodies.find((body) => body.id === id)?.type !== "Wire");
    if (invalid.length > 0) throw new Error(`Curve unjoin requires current Wire bodies: ${invalid.join(", ")}`);
    await this.runtime.mutate(nativeFunction`async function (Command, Factory, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(this);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.curves = args.ids.map(find);
          return await factory.commit();
        } catch (error) {
          failure = error;
          throw error;
        }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["UnjoinCurvesCommand", "UnjoinCurvesFactory"], [{ ids: uniqueIds }]);
    return await this.state();
  }
  async duplicateCurves(ids, revision) {
    const state = await this.state();
    if (state.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${state.revision}`);
    }
    if (ids.length === 0) throw new Error("At least one Wire ID is required");
    const uniqueIds = [...new Set(ids)];
    if (uniqueIds.length !== ids.length) throw new Error("Wire IDs must be unique");
    const invalid = uniqueIds.filter((id) => state.bodies.find((body) => body.id === id)?.type !== "Wire");
    if (invalid.length > 0) throw new Error(`Curve duplication requires current Wire bodies: ${invalid.join(", ")}`);
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new this.commands.DuplicateCommand(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.curves = args.ids.map(find);
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["CurveDuplicateFactory"], [{ ids: uniqueIds }]);
    return await this.state();
  }
  async createCurvesFromRegions(regionIds, revision) {
    const state = await this.state();
    if (state.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${state.revision}`);
    }
    if (regionIds.length === 0) throw new Error("At least one Region ID is required");
    const uniqueIds = [...new Set(regionIds)];
    if (uniqueIds.length !== regionIds.length) throw new Error("Region IDs must be unique");
    const current = new Set(state.regions.map((region) => region.id));
    const missing = uniqueIds.filter((id) => !current.has(id));
    if (missing.length > 0) throw new Error(`Stale or unknown Region IDs: ${missing.join(", ")}`);
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      const wanted = new Set(args.regionIds);
      const regions = [];
      for (const [, item] of nativeApi.geo.geometryModel) {
        if (item.view?.constructor?.name !== 'SketchIsland') continue;
        for (let index = 0; index < (item.view.regions?.length ?? 0); index += 1) {
          const region = item.view.regions.get(index);
          if (region && wanted.has(String(region.versionId))) regions.push(region);
        }
      }
      const found = new Set(regions.map(region => String(region.versionId)));
      const missing = args.regionIds.filter(id => !found.has(id));
      if (missing.length > 0) throw new Error('Stale or unknown Regions: ' + missing.join(', '));
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new this.commands.DuplicateCommand(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.regions = regions;
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["CreateCurvesFromRegionsFactory"], [{ regionIds: uniqueIds }]);
    return await this.state();
  }
  async joinCurves(ids, revision) {
    const state = await this.state();
    if (state.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${state.revision}`);
    }
    if (ids.length < 2) throw new Error("At least two Wire IDs are required");
    const uniqueIds = [...new Set(ids)];
    if (uniqueIds.length !== ids.length) throw new Error("Wire IDs must be unique");
    const invalid = uniqueIds.filter((id) => state.bodies.find((body) => body.id === id)?.type !== "Wire");
    if (invalid.length > 0) throw new Error(`Curve join requires current Wire bodies: ${invalid.join(", ")}`);
    await this.runtime.mutate(nativeFunction`async function (Command, Factory, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(this);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.curves = args.ids.map(find);
          return await factory.commit();
        } catch (error) {
          failure = error;
          throw error;
        }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["JoinCurvesCommand", "JoinCurvesFactory"], [{ ids: uniqueIds }]);
    return await this.state();
  }
  async rebuildCurves(ids, options, revision) {
    const state = await this.assertRevision(revision);
    if (ids.length === 0) throw new Error("At least one Wire ID is required");
    if (new Set(ids).size !== ids.length) throw new Error("Wire IDs must be unique");
    const invalid = ids.filter((id) => state.bodies.find((body) => body.id === id)?.type !== "Wire");
    if (invalid.length > 0) throw new Error(`Curve rebuild requires current Wire bodies: ${invalid.join(", ")}`);
    const preserveParameterization = options.preserveParameterization ?? false;
    const preserveChain = options.preserveChain ?? true;
    const keepCorners = options.keepCorners ?? true;
    let method;
    let parameters;
    switch (options.method) {
      case "tolerance":
        if (!Number.isFinite(options.toleranceMm) || options.toleranceMm <= 0) throw new Error("Curve rebuild tolerance must be positive");
        method = 0;
        parameters = { tolerance: millimetersToMeters(options.toleranceMm) };
        break;
      case "control-points":
        if (!Number.isInteger(options.pointCount) || options.pointCount < 4 || options.pointCount > 1e4) {
          throw new Error("Curve rebuild control-point count must be an integer from 4 to 10000");
        }
        method = 1;
        parameters = { pointCount: options.pointCount };
        break;
      case "degree-spans":
        if (!Number.isInteger(options.degree) || options.degree < 1 || options.degree > 15) {
          throw new Error("Curve rebuild degree must be an integer from 1 to 15");
        }
        if (!Number.isInteger(options.spans) || options.spans < 1 || options.spans > 1e4 || options.degree + options.spans > 1e4) {
          throw new Error("Curve rebuild spans must produce from 2 to 10000 control points with the selected degree");
        }
        method = 2;
        parameters = { degree: options.degree, spans: options.spans };
        break;
      default:
        throw new Error(`Unsupported curve rebuild method: ${String(options.method)}`);
    }
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${findView}
      ${commandStart("RebuildCurveCommand")}
      factory.curves = args.ids.map(find);
      factory.method = args.method;
      factory.preserveParameterization = args.preserveParameterization;
      factory.preserveChain = args.preserveChain;
      factory.keepCorners = args.keepCorners;
      if (args.method === 0) factory.tolerance = args.parameters.tolerance;
      else if (args.method === 1) factory.pointCount = args.parameters.pointCount;
      else {
        factory.degree = args.parameters.degree;
        factory.spans = args.parameters.spans;
      }
      ${commandEnd}
    }`, ["RebuildCurveFactory"], [{
      ids,
      method,
      parameters,
      preserveParameterization,
      preserveChain,
      keepCorners
    }]);
    return await this.state();
  }
  async raiseCurveDegree(ids, revision) {
    const state = await this.assertRevision(revision);
    if (ids.length === 0) throw new Error("At least one Wire ID is required");
    if (new Set(ids).size !== ids.length) throw new Error("Wire IDs must be unique");
    const invalid = ids.filter((id) => state.bodies.find((body) => body.id === id)?.type !== "Wire");
    if (invalid.length > 0) throw new Error(`Curve degree elevation requires current Wire bodies: ${invalid.join(", ")}`);
    await this.runtime.mutate(nativeFunction`async function (Factory, Command, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.curves = args.ids.map(find);
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["RaiseDegreeCurveFactory", "RaiseDegreeCurveCommand"], [{ ids }]);
    return await this.state();
  }
  async subdivideCurves(ids, revision) {
    const state = await this.assertRevision(revision);
    if (ids.length === 0) throw new Error("At least one Wire ID is required");
    if (new Set(ids).size !== ids.length) throw new Error("Wire IDs must be unique");
    const invalid = ids.filter((id) => state.bodies.find((body) => body.id === id)?.type !== "Wire");
    if (invalid.length > 0) throw new Error(`Curve subdivision requires current Wire bodies: ${invalid.join(", ")}`);
    await this.runtime.mutate(nativeFunction`async function (Factory, Command, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.curves = args.ids.map(find);
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["SubdivideCurveFactory", "SubdivideCurveCommand"], [{ ids }]);
    return await this.state();
  }
  async insertCurveKnot(reference, normalizedParameter, revision) {
    const state = await this.assertRevision(revision);
    if (state.bodies.find((body) => body.id === reference.bodyId)?.type !== "Wire") {
      throw new Error(`Curve knot insertion requires a current Wire body: ${reference.bodyId}`);
    }
    if (!Number.isInteger(reference.segmentEntityId) || reference.segmentEntityId <= 0) {
      throw new Error("Curve knot segment entity ID must be a positive integer");
    }
    if (!Number.isFinite(normalizedParameter) || normalizedParameter <= 0 || normalizedParameter >= 1) {
      throw new Error("Curve knot normalized parameter must be greater than 0 and less than 1");
    }
    await this.runtime.mutate(nativeFunction`async function (Factory, Command, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      const wire = find(args.reference.bodyId);
      if (wire?.constructor?.name !== 'Wire') throw new Error('Curve knot source is no longer a Wire');
      let segment;
      let edge;
      for (const candidate of Array.from(wire.segments ?? [])) {
        const model = nativeApi.db.lookupTopologyItem(candidate);
        if (Number(model?.Id?.()) !== args.reference.segmentEntityId) continue;
        segment = candidate;
        edge = model;
        break;
      }
      if (!segment || !edge) throw new Error('Stale or unknown curve segment: ' + args.reference.bodyId + ':' + args.reference.segmentEntityId);
      const wrapped = edge.GetCurve();
      const curve = wrapped?.curve ?? wrapped;
      if (curve?.constructor?.name !== 'BCurve') throw new Error('Curve knot insertion requires a native B-Spline segment');
      const nativeParameter = edge.Denormalize(args.normalizedParameter);
      if (!Number.isFinite(nativeParameter)) throw new Error('Native curve parameter is unavailable');

      let failure;
      const command = new Command(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.segment = segment;
          nativeApi.configureCurveKnot(factory, nativeParameter);
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["InsertKnotFactory", "InsertKnotCommand"], [{ reference, normalizedParameter }]);
    return await this.state();
  }
  async splitCurveSegment(reference, normalizedParameter, revision) {
    const state = await this.assertRevision(revision);
    if (state.bodies.find((body) => body.id === reference.bodyId)?.type !== "Wire") {
      throw new Error(`Curve segment split requires a current Wire body: ${reference.bodyId}`);
    }
    if (!Number.isInteger(reference.segmentEntityId) || reference.segmentEntityId <= 0) {
      throw new Error("Curve split segment entity ID must be a positive integer");
    }
    if (!Number.isFinite(normalizedParameter) || normalizedParameter <= 0 || normalizedParameter >= 1) {
      throw new Error("Curve split normalized parameter must be greater than 0 and less than 1");
    }
    await this.runtime.mutate(nativeFunction`async function (Factory, Command, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      const wire = find(args.reference.bodyId);
      if (wire?.constructor?.name !== 'Wire') throw new Error('Curve split source is no longer a Wire');
      let segment;
      let edge;
      for (const candidate of Array.from(wire.segments ?? [])) {
        const model = nativeApi.db.lookupTopologyItem(candidate);
        if (Number(model?.Id?.()) !== args.reference.segmentEntityId) continue;
        segment = candidate;
        edge = model;
        break;
      }
      if (!segment || !edge) throw new Error('Stale or unknown curve segment: ' + args.reference.bodyId + ':' + args.reference.segmentEntityId);
      if (edge.IsPeriodic()) throw new Error('Periodic closed curve segments cannot be split at only one point');

      let failure;
      const command = new Command(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          nativeApi.configureCurveSplit(factory, segment, args.normalizedParameter);
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["SplitSegmentFactory", "SplitSegmentCommand"], [{ reference, normalizedParameter }]);
    return await this.state();
  }
  async planarizeCurves(ids, originMm, normal, revision) {
    const state = await this.assertRevision(revision);
    if (ids.length === 0) throw new Error("At least one Wire ID is required");
    if (new Set(ids).size !== ids.length) throw new Error("Wire IDs must be unique");
    const invalid = ids.filter((id) => state.bodies.find((body) => body.id === id)?.type !== "Wire");
    if (invalid.length > 0) throw new Error(`Curve planarization requires current Wire bodies: ${invalid.join(", ")}`);
    const unitNormal = normalize(normal);
    await this.runtime.mutate(nativeFunction`async function (Factory, Command, Vector, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.curves = args.ids.map(find);
          factory.origin.copy(new Vector(...args.origin));
          factory.normal.copy(new Vector(...args.normal));
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["PlanarizeCurveFactory", "DeformCurveCommand", "Vector3"], [{ ids, origin: toMeters(originMm), normal: unitNormal }]);
    return await this.state();
  }
  async moveCurveControlPoints(points, deltaMm, revision) {
    await this.assertCurveControlPointReferences(points, revision);
    if (deltaMm.some((value) => !Number.isFinite(value)) || Math.hypot(...deltaMm) === 0) {
      throw new Error("Curve control point move delta must be a finite nonzero vector");
    }
    await this.runtime.mutate(nativeFunction`async function (Factory, Command, args) {
      ${findCurveControlPoints}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          nativeApi.setCurveControlPoints(factory, vertices, cvs);
          factory.move.fromArray(args.delta);
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["MultiMoveControlPointFactory", "MoveControlPointCommand"], [{ points, delta: toMeters(deltaMm) }]);
    return await this.state();
  }
  async slideCurveControlPoints(points, direction, distanceMm, revision) {
    const inventory = await this.assertCurveControlPointReferences(points, revision);
    if (!Number.isFinite(distanceMm) || distanceMm <= 0) {
      throw new Error("Curve control point slide distance must be finite and positive");
    }
    const nativeDirection = direction === "positive-u" ? "posU" : direction === "negative-u" ? "negU" : void 0;
    if (!nativeDirection) throw new Error(`Unsupported curve control point slide direction: ${String(direction)}`);
    const slideable = new Set(inventory.curves.flatMap((curve) => [
      ...curve.boundaryVertices.filter((point) => point.slideDirections).map((point) => `${curve.id}:vertex:${point.reference.pointId}`),
      ...curve.interiorControlPoints.filter((point) => point.slideDirections).map((point) => `${curve.id}:control-point:${point.reference.pointId}`)
    ]));
    const unsupported8 = points.filter((point) => !slideable.has(`${point.bodyId}:${point.kind}:${point.pointId}`));
    if (unsupported8.length > 0) {
      throw new Error(`Native slide directions are unavailable for curve control points: ${unsupported8.map((point) => `${point.bodyId}:${point.kind}:${point.pointId}`).join(", ")}`);
    }
    await this.runtime.mutate(nativeFunction`async function (Factory, Command, args) {
      ${findCurveControlPoints}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          nativeApi.setCurveControlPoints(factory, vertices, cvs);
          factory.direction = nativeApi.slideDirection(args.direction);
          factory.distance = args.distance;
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["MultiSlideControlPointFactory", "MoveControlPointCommand"], [{
      points,
      direction: nativeDirection,
      distance: millimetersToMeters(distanceMm)
    }]);
    return await this.state();
  }
  async rotateCurveControlPoints(points, pivotMm, axis, degrees, revision) {
    await this.assertCurveControlPointReferences(points, revision);
    if (!Number.isFinite(degrees) || degrees === 0) throw new Error("Curve control point rotation angle must be finite and nonzero");
    const unitAxis = normalize(axis);
    await this.runtime.mutate(nativeFunction`async function (Factory, Command, Vector, Quaternion, args) {
      ${findCurveControlPoints}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          nativeApi.setCurveControlPoints(factory, vertices, cvs);
          factory.pivot.fromArray(args.pivot);
          factory.rotation.copy(new Quaternion().setFromAxisAngle(new Vector(...args.axis), args.radians));
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["MultiRotateControlPointFactory", "RotateControlPointCommand", "Vector3", "Quaternion"], [{
      points,
      pivot: toMeters(pivotMm),
      axis: unitAxis,
      radians: degreesToRadians(degrees)
    }]);
    return await this.state();
  }
  async scaleCurveControlPoints(points, pivotMm, factors, revision) {
    await this.assertCurveControlPointReferences(points, revision);
    if (factors.some((value) => !Number.isFinite(value) || value <= 0)) {
      throw new Error("Curve control point scale factors must be finite and positive");
    }
    if (factors.every((value) => value === 1)) throw new Error("Curve control point scale must change at least one factor");
    await this.runtime.mutate(nativeFunction`async function (Factory, Command, args) {
      ${findCurveControlPoints}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          nativeApi.setCurveControlPoints(factory, vertices, cvs);
          factory.pivot.fromArray(args.pivot);
          factory.scale.fromArray(args.factors);
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["MultiScaleControlPointFactory", "ScaleControlPointCommand"], [{ points, pivot: toMeters(pivotMm), factors }]);
    return await this.state();
  }
  async deleteCurveControlPoints(points, revision) {
    await this.assertCurveControlPointReferences(points, revision);
    if (points.some((point) => point.kind !== "control-point")) {
      throw new Error("Only interior B-Spline control points can be deleted");
    }
    const bodyIds = new Set(points.map((point) => point.bodyId));
    if (bodyIds.size !== 1) throw new Error("Deleted curve control points must belong to one Wire");
    await this.runtime.mutate(nativeFunction`async function (Factory, Command, args) {
      ${findCurveControlPoints}
      if (vertices.length > 0 || cvs.length !== args.points.length) throw new Error('Only interior B-Spline control points can be deleted');
      const view = views.get(args.points[0].bodyId);
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.curve = view;
          nativeApi.setCurveControlPoints(factory, [], cvs);
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["DeleteControlPointFactory", "DeleteControlPointCommand"], [{ points }]);
    return await this.state();
  }
  async reverseCurves(ids, revision) {
    const state = await this.state();
    if (state.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${state.revision}`);
    }
    if (ids.length === 0) throw new Error("At least one Wire ID is required");
    const uniqueIds = [...new Set(ids)];
    if (uniqueIds.length !== ids.length) throw new Error("Wire IDs must be unique");
    const invalid = uniqueIds.filter((id) => state.bodies.find((body) => body.id === id)?.type !== "Wire");
    if (invalid.length > 0) throw new Error(`Curve reversal requires current Wire bodies: ${invalid.join(", ")}`);
    await this.runtime.mutate(nativeFunction`async function (Command, Factory, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(this);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.curves = args.ids.map(find);
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["ReverseCurveCommand", "ReverseCurveFactory"], [{ ids: uniqueIds }]);
    return await this.state();
  }
  async reverseSheets(ids, revision) {
    const state = await this.state();
    if (state.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${state.revision}`);
    }
    if (ids.length === 0) throw new Error("At least one Sheet ID is required");
    const uniqueIds = [...new Set(ids)];
    if (uniqueIds.length !== ids.length) throw new Error("Sheet IDs must be unique");
    const invalid = uniqueIds.filter((id) => state.bodies.find((body) => body.id === id)?.type !== "Sheet");
    if (invalid.length > 0) throw new Error(`Sheet reversal requires current Sheet bodies: ${invalid.join(", ")}`);
    await this.runtime.mutate(nativeFunction`async function (Command, Factory, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(this);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.sheets = args.ids.map(find);
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["ReverseSheetCommand", "ReverseSheetFactory"], [{ ids: uniqueIds }]);
    return await this.state();
  }
  async createBodyOutlines(ids, planeIdentity, placement, revision) {
    const state = await this.syncConstructionState(revision);
    if (ids.length === 0) throw new Error("At least one Solid or Sheet is required for body outlines");
    const uniqueIds = [...new Set(ids)];
    if (uniqueIds.length !== ids.length) throw new Error("Body outline IDs must be unique");
    if (placement !== "source" && placement !== "workplane") {
      throw new Error(`Unsupported body outline placement: ${String(placement)}`);
    }
    const invalid = uniqueIds.filter((id) => {
      const type = state.bodies.find((body) => body.id === id)?.type;
      return type !== "Solid" && type !== "Sheet";
    });
    if (invalid.length > 0) throw new Error(`Body outlines require current Solid or Sheet bodies: ${invalid.join(", ")}`);
    const plane = this.datumRegistry.requireCurrentPlane(planeIdentity, state.documentToken, state.revision);
    const factoryBinding = placement === "source" ? "CreateOutlineFromShellsFactory" : "ProjectOutlineFromShellsFactory";
    await this.runtime.mutate(nativeFunction`async function (Factory, Database, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const viewport = Array.from(this.viewports)[0];
      if (!viewport) throw new Error('Plasticity viewport is unavailable');
      let selected;
      if (args.plane.source === 'standard') {
        selected = Database[args.plane.nativeId];
      } else {
        const snapshot = this.planes.snapshot();
        const idEntries = snapshot.ids instanceof Map ? Array.from(snapshot.ids) : Object.entries(snapshot.ids ?? {});
        const idEntry = idEntries.find(([, nativeId]) => String(nativeId) === args.plane.nativeId);
        const index = idEntry ? Number(idEntry[0]) : undefined;
        selected = snapshot.planes?.[index];
      }
      if (!selected) throw new Error('Construction plane is unavailable: ' + args.plane.nativeId);
      const previous = viewport.constructionPlane;
      viewport.constructionPlane = selected;
      if (viewport.constructionPlane !== selected) throw new Error('Plasticity did not activate the requested outline plane');
      viewport.setNeedsRender();

      const shells = args.ids.map(id => {
        const view = find(id);
        if (view.constructor.name !== 'Solid' && view.constructor.name !== 'Sheet') {
          throw new Error('Body outline inputs must be Solid or Sheet bodies');
        }
        return view;
      });
      const editor = this;
      let failure;
      const command = new this.commands.GroupSelectedCommand(this);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.shells = shells;
          return await factory.commit();
        } catch (error) {
          failure = error;
          viewport.constructionPlane = previous;
          viewport.setNeedsRender();
          throw error;
        }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, [factoryBinding, "ConstructionPlaneDatabase"], [{
      ids: uniqueIds,
      plane: { id: plane.id, nativeId: plane.nativeId, source: plane.source }
    }]);
    return await this.state();
  }
  async curvePattern(ids, spineId, count, revision) {
    const state = await this.state();
    if (state.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${state.revision}`);
    }
    if (ids.length === 0) throw new Error("At least one Solid or Sheet is required for a curve pattern");
    const uniqueIds = [...new Set(ids)];
    if (uniqueIds.length !== ids.length) throw new Error("Curve-pattern body IDs must be unique");
    const invalid = uniqueIds.filter((id) => {
      const type = state.bodies.find((body) => body.id === id)?.type;
      return type !== "Solid" && type !== "Sheet";
    });
    if (invalid.length > 0) throw new Error(`Curve pattern requires current Solid or Sheet bodies: ${invalid.join(", ")}`);
    if (state.bodies.find((body) => body.id === spineId)?.type !== "Wire") {
      throw new Error(`Curve pattern requires a current Wire spine: ${spineId}`);
    }
    if (!Number.isInteger(count) || count < 2 || count > 1e3) {
      throw new Error("Curve-pattern count must be an integer between 2 and 1000");
    }
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new this.commands.GroupSelectedCommand(this);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          const spine = find(args.spineId);
          if (spine.constructor.name !== 'Wire') throw new Error('Curve pattern spine must be a Wire');
          factory.items = args.ids.map(find);
          factory.curve = spine;
          factory.num = args.count;
          factory.shouldMakeInstances = false;
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["CurveArrayFactory"], [{ ids: uniqueIds, spineId, count }]);
    return await this.state();
  }
  async projectCurvesOntoBody(targetId, curveIds, direction, options, revision) {
    await this.assertRevision(revision);
    if (curveIds.length === 0) throw new Error("At least one Wire ID is required");
    const uniqueIds = [...new Set(curveIds)];
    if (uniqueIds.length !== curveIds.length) throw new Error("Wire IDs must be unique");
    if (uniqueIds.includes(targetId)) throw new Error("Projection curves must not include the target body");
    const length = Math.hypot(...direction);
    if (!Number.isFinite(length) || length === 0) throw new Error("Projection direction must be nonzero");
    const normalizedDirection = direction.map((value) => value / length);
    const completion = options.completion ?? "none";
    const completionName = { none: "None", edge: "Edge", "face-set": "FaceSet" }[completion];
    if (!completionName) throw new Error(`Unsupported projection completion: ${completion}`);
    await this.runtime.mutate(nativeFunction`async function (Factory, Vector, ProjectionMethod, ProjectionCompletionType, args) {
      const find = id => {
        for (const [versionId, item] of nativeApi.geo.geometryModel) {
          if (nativeApi.db.lookupStableId(versionId) === id) return item.view;
        }
        throw new Error('Unknown body ID: ' + id);
      };
      ${commandStart("ProjectCurveBodyCommand")}
      const target = find(args.targetId);
      if (target.constructor.name === 'Wire') throw new Error('Projection target must be a surface body');
      const curves = args.curveIds.map(id => {
        const curve = find(id);
        if (curve.constructor.name !== 'Wire') throw new Error('Projection inputs must be Wire bodies');
        return curve;
      });
      factory.target = target;
      factory.curves = curves;
      factory.method = ProjectionMethod.Vector;
      factory.direction.copy(new Vector(...args.direction));
      factory.bidirectional = args.bidirectional;
      factory.occlude = args.occlude;
      factory.complete = ProjectionCompletionType[args.completionName];
      ${commandEnd}
    }`, ["ProjectCurveBodyFactory", "Vector3", "ProjectionMethod", "ProjectionCompletionType"], [{
      targetId,
      curveIds: uniqueIds,
      direction: normalizedDirection,
      bidirectional: options.bidirectional ?? false,
      occlude: options.occlude ?? true,
      completionName
    }]);
    return await this.state();
  }
  async createBodyIntersectionCurves(targetId, toolIds, revision) {
    const state = await this.state();
    if (state.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${state.revision}`);
    }
    if (toolIds.length === 0) throw new Error("At least one intersection tool body is required");
    const uniqueIds = [...new Set(toolIds)];
    if (uniqueIds.length !== toolIds.length) throw new Error("Intersection tool body IDs must be unique");
    if (uniqueIds.includes(targetId)) throw new Error("The intersection target cannot also be a tool body");
    const targetType = state.bodies.find((body) => body.id === targetId)?.type;
    if (targetType !== "Solid" && targetType !== "Sheet") {
      throw new Error(`Body intersection target must be a current Solid or Sheet: ${targetId}`);
    }
    const invalid = uniqueIds.filter((id) => {
      const type = state.bodies.find((body) => body.id === id)?.type;
      return type !== "Solid" && type !== "Sheet";
    });
    if (invalid.length > 0) throw new Error(`Body intersection tools must be current Solid or Sheet bodies: ${invalid.join(", ")}`);
    await this.runtime.mutate(nativeFunction`async function (Command, Factory, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.target = find(args.targetId);
          factory.tools = args.toolIds.map(find);
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["ProjectBodyBodyCommand", "ProjectBodyBodyFactory"], [{ targetId, toolIds: uniqueIds }]);
    return await this.state();
  }
  async projectCurvePair(firstId, firstDirection, secondId, secondDirection, projectionDepthMm, revision) {
    const state = await this.state();
    if (state.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${state.revision}`);
    }
    if (firstId === secondId) throw new Error("Curve projection requires two distinct Wire bodies");
    for (const id of [firstId, secondId]) {
      if (state.bodies.find((body) => body.id === id)?.type !== "Wire") {
        throw new Error(`Curve projection requires a current Wire body: ${id}`);
      }
    }
    const normalize9 = (value, label) => {
      const length = Math.hypot(...value);
      if (!Number.isFinite(length) || length === 0) throw new Error(`${label} must be nonzero`);
      return value.map((component) => component / length);
    };
    const first = normalize9(firstDirection, "First projection direction");
    const second = normalize9(secondDirection, "Second projection direction");
    const crossLength = Math.hypot(
      first[1] * second[2] - first[2] * second[1],
      first[2] * second[0] - first[0] * second[2],
      first[0] * second[1] - first[1] * second[0]
    );
    if (crossLength <= 1e-9) throw new Error("Curve projection directions must not be parallel");
    if (!Number.isFinite(projectionDepthMm) || projectionDepthMm <= 0) {
      throw new Error("Curve projection depth must be positive");
    }
    await this.runtime.mutate(nativeFunction`async function (Command, Factory, Vector, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.curve1 = find(args.firstId);
          factory.curve2 = find(args.secondId);
          factory.extrude1.direction.copy(new Vector(...args.firstDirection));
          factory.extrude1.distance1 = args.projectionDepth;
          factory.extrude1.distance2 = -args.projectionDepth;
          factory.extrude2.direction.copy(new Vector(...args.secondDirection));
          factory.extrude2.distance1 = args.projectionDepth;
          factory.extrude2.distance2 = -args.projectionDepth;
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["ProjectCurveCurveCommand", "ProjectCurveCurveFactory", "Vector3"], [{
      firstId,
      firstDirection: first,
      secondId,
      secondDirection: second,
      projectionDepth: millimetersToMeters(projectionDepthMm)
    }]);
    return await this.state();
  }
  async insertIsoparamEdges(face, direction, count, revision) {
    const state = await this.state();
    if (state.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${state.revision}`);
    }
    const body = state.bodies.find((candidate) => candidate.id === face.bodyId);
    if (body?.type !== "Solid" && body?.type !== "Sheet" || !body.faceIds.includes(face.faceId)) {
      throw new Error(`Isoparam insertion requires a current Solid or Sheet face: ${face.bodyId}:${face.faceId}`);
    }
    if (!Number.isInteger(count) || count < 1 || count > 1e3) {
      throw new Error("Isoparam count must be an integer between 1 and 1000");
    }
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${findFaceViews}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new this.commands.IsoparamCommand(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.shell = find(args.faces[0].bodyId);
          factory.face = selectedFaces[0];
          factory.count = args.count;
          if (factory.uOrV !== args.uOrV) factory.toggleUV();
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["IsoparamFactory"], [{ faces: [face], count, uOrV: direction === "u" }]);
    return await this.state();
  }
  async raiseSurfaceDegree(faces, revision) {
    const state = await this.assertRevision(revision);
    requireTopologySelection(state, faces, "face");
    const invalid = faces.filter((reference) => {
      const body = state.bodies.find((candidate) => candidate.id === reference.bodyId);
      return body?.type !== "Solid" && body?.type !== "Sheet" || body.faces.find((face) => face.id === reference.faceId)?.surfaceType !== "BSurf";
    });
    if (invalid.length > 0) {
      throw new Error(`Surface degree elevation requires current B-Surface faces: ${invalid.map((face) => `${face.bodyId}:${face.faceId}`).join(", ")}`);
    }
    await this.runtime.mutate(nativeFunction`async function (Factory, Command, args) {
      ${findFaceViews}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.faces = selectedFaces;
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["RaiseDegreeFaceFactory", "RaiseDegreeFaceCommand"], [{ faces }]);
    return await this.state();
  }
  async rebuildFace(face, toleranceMm, revision) {
    const state = await this.assertRevision(revision);
    requireTopologySelection(state, [face], "face");
    const body = state.bodies.find((candidate) => candidate.id === face.bodyId);
    if (body?.type !== "Solid" && body?.type !== "Sheet") {
      throw new Error(`Face rebuild requires a current Solid or Sheet body: ${face.bodyId}`);
    }
    if (!Number.isFinite(toleranceMm) || toleranceMm <= 0 || toleranceMm > 10) {
      throw new Error("Face rebuild tolerance must be positive and no greater than 10 mm");
    }
    await this.runtime.mutate(nativeFunction`async function (Factory, Command, RebuildFaceMethod, ChangeEdgeMethod, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      const view = find(args.face.bodyId);
      if (view?.constructor?.name !== 'Solid' && view?.constructor?.name !== 'Sheet') {
        throw new Error('Face rebuild source is no longer a Solid or Sheet');
      }
      const index = view.high.faces.versionIds.indexOf(args.face.faceId);
      if (index < 0) throw new Error('Stale or unknown face: ' + args.face.faceId);
      const selectedFace = view.high.faces.get(index);
      let failure;
      const command = new Command(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.shell = view;
          factory.face = selectedFace;
          factory.method = RebuildFaceMethod.Refit;
          factory.tolerance = args.tolerance;
          factory.changeEdgeMethod = ChangeEdgeMethod.Project;
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["RebuildFaceFactory", "RebuildFaceCommand", "RebuildFaceMethod", "ChangeEdgeMethod"], [{
      face,
      tolerance: millimetersToMeters(toleranceMm)
    }]);
    return await this.state();
  }
  async matchFaces(faces, replacement, revision) {
    const state = await this.assertRevision(revision);
    if (faces.length === 0) throw new Error("At least one source face is required for face matching");
    requireTopologySelection(state, [...faces, replacement], "face");
    const invalidBodies = [...new Set([...faces, replacement].map((reference) => reference.bodyId))].filter((bodyId) => {
      const type = state.bodies.find((body) => body.id === bodyId)?.type;
      return type !== "Solid" && type !== "Sheet";
    });
    if (invalidBodies.length > 0) {
      throw new Error(`Face matching requires current Solid or Sheet bodies: ${invalidBodies.join(", ")}`);
    }
    await this.runtime.mutate(nativeFunction`async function (Factory, Command, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      const face = reference => {
        const view = find(reference.bodyId);
        if (view?.constructor?.name !== 'Solid' && view?.constructor?.name !== 'Sheet') {
          throw new Error('Face matching input is no longer a Solid or Sheet');
        }
        const index = view.high.faces.versionIds.indexOf(reference.faceId);
        if (index < 0) throw new Error('Stale or unknown matching face: ' + reference.bodyId + ':' + reference.faceId);
        return view.high.faces.get(index);
      };
      const sourceShells = Array.from(new Set(args.faces.map(reference => find(reference.bodyId))));
      const sourceFaces = args.faces.map(face);
      const replacementFace = face(args.replacement);
      let failure;
      const command = new Command(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.shells = sourceShells;
          factory.faces = sourceFaces;
          factory.replacement = replacementFace;
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["MatchFaceFactory", "MatchFaceCommand"], [{ faces, replacement }]);
    return await this.state();
  }
  async untrimFaces(faces, revision) {
    const state = await this.assertRevision(revision);
    requireTopologySelection(state, faces, "face");
    const invalidBodies = [...new Set(faces.map((reference) => reference.bodyId))].filter((bodyId) => {
      const type = state.bodies.find((body) => body.id === bodyId)?.type;
      return type !== "Solid" && type !== "Sheet";
    });
    if (invalidBodies.length > 0) throw new Error(`Surface untrim requires current Solid or Sheet bodies: ${invalidBodies.join(", ")}`);
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${findFaceViews}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new this.commands.UntrimCommand(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.faces = selectedFaces;
          factory.keepEdges = false;
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["UntrimFactory"], [{ faces }]);
    return await this.state();
  }
  async imprintCurvesOnBody(targetId, curveIds, direction, options, revision) {
    await this.assertRevision(revision);
    if (curveIds.length === 0) throw new Error("At least one Wire ID is required");
    const uniqueIds = [...new Set(curveIds)];
    if (uniqueIds.length !== curveIds.length) throw new Error("Wire IDs must be unique");
    if (uniqueIds.includes(targetId)) throw new Error("Imprint curves must not include the target body");
    const projectionMethod = options.projectionMethod ?? "vector";
    if (projectionMethod !== "vector" && projectionMethod !== "normal") throw new Error("Unsupported imprint projection method");
    if (projectionMethod === "normal" && direction !== void 0) throw new Error("Imprint direction is only valid for vector projection");
    const length = direction ? Math.hypot(...direction) : 0;
    if (projectionMethod === "vector" && (!Number.isFinite(length) || length === 0)) throw new Error("Imprint vector direction must be nonzero");
    const normalizedDirection = direction ? direction.map((value) => value / length) : null;
    const completion = options.completion ?? "none";
    const completionName = { none: "None", edge: "Edge", "face-set": "FaceSet" }[completion];
    if (!completionName) throw new Error(`Unsupported imprint completion: ${completion}`);
    await this.runtime.mutate(nativeFunction`async function (Factory, Vector, ProjectionMethod, ProjectionCompletionType, args) {
      ${findView}
      ${commandStart("ImprintCurveBodyCommand")}
      const target = find(args.targetId);
      if (target.constructor.name === 'Wire') throw new Error('Imprint target must be a surface body');
      const curves = args.curveIds.map(id => {
        const curve = find(id);
        if (curve.constructor.name !== 'Wire') throw new Error('Imprint inputs must be Wire bodies');
        return curve;
      });
      factory.target = target;
      factory.curves = curves;
      factory.method = ProjectionMethod[args.projectionMethodName];
      if (args.direction) factory.direction.copy(new Vector(...args.direction));
      factory.bidirectional = args.bidirectional;
      factory.occlude = args.occlude;
      factory.complete = ProjectionCompletionType[args.completionName];
      ${commandEnd}
    }`, ["ImprintCurveBodyFactory", "Vector3", "ProjectionMethod", "ProjectionCompletionType"], [{
      targetId,
      curveIds: uniqueIds,
      direction: normalizedDirection,
      projectionMethodName: projectionMethod === "normal" ? "Normal" : "Vector",
      bidirectional: options.bidirectional ?? false,
      occlude: options.occlude ?? true,
      completionName
    }]);
    return await this.state();
  }
  async imprintBodies(targetId, toolIds, revision) {
    const state = await this.state();
    if (state.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${state.revision}`);
    }
    if (toolIds.length === 0) throw new Error("At least one imprint tool body is required");
    const uniqueIds = [...new Set(toolIds)];
    if (uniqueIds.length !== toolIds.length) throw new Error("Imprint tool body IDs must be unique");
    if (uniqueIds.includes(targetId)) throw new Error("The imprint target cannot also be a tool body");
    const targetType = state.bodies.find((body) => body.id === targetId)?.type;
    if (targetType !== "Solid" && targetType !== "Sheet") {
      throw new Error(`Body imprint target must be a current Solid or Sheet: ${targetId}`);
    }
    const invalid = uniqueIds.filter((id) => {
      const type = state.bodies.find((body) => body.id === id)?.type;
      return type !== "Solid" && type !== "Sheet";
    });
    if (invalid.length > 0) throw new Error(`Body imprint tools must be current Solid or Sheet bodies: ${invalid.join(", ")}`);
    await this.runtime.mutate(nativeFunction`async function (Command, Factory, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(this);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.target = find(args.targetId);
          factory.tools = args.toolIds.map(find);
          factory.imprintTool = false;
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["ImprintBodyBodyCommand", "ImprintBodyBodyFactory"], [{ targetId, toolIds: uniqueIds }]);
    return await this.state();
  }
  async sweepRegions(regionIds, spineId, options, revision) {
    const state = await this.state();
    if (state.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${state.revision}`);
    }
    if (regionIds.length === 0) throw new Error("At least one Region ID is required");
    const uniqueIds = [...new Set(regionIds)];
    if (uniqueIds.length !== regionIds.length) throw new Error("Region IDs must be unique");
    const selected = uniqueIds.map((id) => state.regions.find((region) => region.id === id));
    const missing = uniqueIds.filter((_id, index) => !selected[index]);
    if (missing.length > 0) throw new Error(`Stale or unknown regions: ${missing.join(", ")}`);
    const spine = state.bodies.find((body) => body.id === spineId);
    if (!spine || spine.type !== "Wire") throw new Error(`Sweep requires a current Wire spine: ${spineId}`);
    if (selected.some((region) => region.sketchWireIds.includes(spineId))) {
      throw new Error("Sweep spine must not be one of the Region profile curves");
    }
    const scale8 = options.scale ?? 1;
    if (!Number.isFinite(scale8) || scale8 <= 0) throw new Error("Sweep scale must be positive");
    const twistDegrees = options.twistDegrees ?? 0;
    if (!Number.isFinite(twistDegrees)) throw new Error("Sweep twist must be finite");
    const alignmentName = { normal: "Normal", parallel: "Parallel", transport: "Transport" }[options.alignment ?? "normal"];
    const cornerName = { miter: "Mitre", round: "Round" }[options.corner ?? "miter"];
    await this.runtime.mutate(nativeFunction`async function (Factory, SweepAlignmentType, SweepCornerType, args) {
      ${commandStart("SweepCommand")}
      const wanted = new Set(args.regionIds);
      const regions = [];
      let spine;
      for (const [versionId, item] of nativeApi.geo.geometryModel) {
        if (nativeApi.db.lookupStableId(versionId) === args.spineId) spine = item.view;
        if (!nativeApi.geo.automatics.has(versionId) || item.view?.constructor?.name !== 'SketchIsland') continue;
        for (let index = 0; index < (item.view.regions?.length ?? 0); index += 1) {
          const region = item.view.regions.get(index);
          if (region && wanted.has(String(region.versionId))) regions.push(region);
        }
      }
      if (!spine || spine.constructor.name !== 'Wire') throw new Error('Stale or unknown sweep spine');
      const found = new Set(regions.map(region => String(region.versionId)));
      const missing = args.regionIds.filter(id => !found.has(id));
      if (missing.length > 0) throw new Error('Stale or unknown regions: ' + missing.join(', '));
      factory.regions = regions;
      factory.spine = spine;
      factory.alignment = SweepAlignmentType[args.alignmentName];
      factory.cornerType = SweepCornerType[args.cornerName];
      factory.twistDegrees = args.twistDegrees;
      factory.scale = args.scale;
      factory.simplify = args.simplify;
      ${commandEnd}
    }`, ["SweepFactory", "SweepAlignmentType", "SweepCornerType"], [{
      regionIds: uniqueIds,
      spineId,
      alignmentName,
      cornerName,
      twistDegrees,
      scale: scale8,
      simplify: options.simplify ?? false
    }]);
    return await this.state();
  }
  async loftRegions(regionIds, options, revision) {
    const state = await this.state();
    if (state.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${state.revision}`);
    }
    if (regionIds.length < 2) throw new Error("Loft requires at least two Region profiles");
    const uniqueIds = [...new Set(regionIds)];
    if (uniqueIds.length !== regionIds.length) throw new Error("Loft Region IDs must be unique");
    if (options.closed && uniqueIds.length < 3) throw new Error("Closed loft requires at least three Region profiles");
    const selected = uniqueIds.map((id) => state.regions.find((region) => region.id === id));
    const missing = uniqueIds.filter((_id, index) => !selected[index]);
    if (missing.length > 0) throw new Error(`Stale or unknown regions: ${missing.join(", ")}`);
    if (new Set(selected.map((region) => region.islandVersionId)).size !== selected.length) {
      throw new Error("Loft profiles must come from different sketch islands");
    }
    const guideIds = options.guideIds ?? [];
    if (new Set(guideIds).size !== guideIds.length) throw new Error("Loft guide IDs must be unique");
    const invalidGuides = guideIds.filter((id) => state.bodies.find((body) => body.id === id)?.type !== "Wire");
    if (invalidGuides.length > 0) throw new Error(`Loft guides must be current Wire bodies: ${invalidGuides.join(", ")}`);
    const profileWireIds = new Set(selected.flatMap((region) => region.sketchWireIds));
    const profileGuides = guideIds.filter((id) => profileWireIds.has(id));
    if (profileGuides.length > 0) throw new Error(`Loft guide must not reuse a profile Wire: ${profileGuides.join(", ")}`);
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${findView}
      ${commandStart("LoftCommand")}
      const available = new Map();
      for (const [versionId, item] of nativeApi.geo.geometryModel) {
        if (!nativeApi.geo.automatics.has(versionId) || item.view?.constructor?.name !== 'SketchIsland') continue;
        for (let index = 0; index < (item.view.regions?.length ?? 0); index += 1) {
          const region = item.view.regions.get(index);
          if (region) available.set(String(region.versionId), region);
        }
      }
      factory.regions = args.regionIds.map(id => {
        const region = available.get(id);
        if (!region) throw new Error('Stale or unknown Region: ' + id);
        return region;
      });
      if (args.guideIds.length > 0) {
        factory.guides = args.guideIds.map(id => {
          const guide = find(id);
          if (guide.constructor.name !== 'Wire') throw new Error('Loft guides must be Wire bodies');
          return guide;
        });
      }
      factory.trimGuides = args.trimGuides;
      factory.closed = args.closed;
      factory.simplify = args.simplify;
      ${commandEnd}
    }`, ["RegionLoftFactory"], [{
      regionIds: uniqueIds,
      guideIds,
      trimGuides: options.trimGuides ?? true,
      closed: options.closed ?? false,
      simplify: options.simplify ?? true
    }]);
    return await this.state();
  }
  async loftCurves(profileIds, options, revision) {
    const state = await this.assertRevision(revision);
    if (profileIds.length < 2) throw new Error("Curve loft requires at least two ordered Wire profiles");
    if (new Set(profileIds).size !== profileIds.length) throw new Error("Curve loft profile IDs must be unique");
    if (options.closed && profileIds.length < 3) throw new Error("Closed curve loft requires at least three Wire profiles");
    const invalidProfiles = profileIds.filter((id) => state.bodies.find((body) => body.id === id)?.type !== "Wire");
    if (invalidProfiles.length > 0) throw new Error(`Curve loft profiles must be current Wire bodies: ${invalidProfiles.join(", ")}`);
    const guideIds = options.guideIds ?? [];
    if (new Set(guideIds).size !== guideIds.length) throw new Error("Curve loft guide IDs must be unique");
    const invalidGuides = guideIds.filter((id) => state.bodies.find((body) => body.id === id)?.type !== "Wire");
    if (invalidGuides.length > 0) throw new Error(`Curve loft guides must be current Wire bodies: ${invalidGuides.join(", ")}`);
    const profileSet = new Set(profileIds);
    const profileGuides = guideIds.filter((id) => profileSet.has(id));
    if (profileGuides.length > 0) throw new Error(`Curve loft guide must not reuse a profile Wire: ${profileGuides.join(", ")}`);
    const startMagnitude = options.startMagnitude ?? 1;
    const endMagnitude = options.endMagnitude ?? 1;
    if (!Number.isFinite(startMagnitude) || startMagnitude <= 0 || !Number.isFinite(endMagnitude) || endMagnitude <= 0) {
      throw new Error("Curve loft start and end magnitudes must be finite and positive");
    }
    const curvature = { natural: "Natural", unconstrained: "Unconstrained", clamped: "Clamped" }[options.curvature ?? "unconstrained"];
    await this.runtime.mutate(nativeFunction`async function (Factory, Command, Curvature, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      editor.selection.selected.removeAll();
      let failure;
      const command = new Command(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.profiles = args.profileIds.map(find);
          if (args.guideIds.length > 0) factory.guides = args.guideIds.map(find);
          factory.trimGuides = args.trimGuides;
          factory.trimProfiles = args.trimProfiles;
          factory.closed = args.closed;
          factory.simplify = args.simplify;
          factory.curvature = Curvature[args.curvature];
          factory.startMagnitude = args.startMagnitude;
          factory.endMagnitude = args.endMagnitude;
          factory.join = false;
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["CurveLoftFactory", "LoftEdgeCommand", "LoftCurvatureType"], [{
      profileIds,
      guideIds,
      trimGuides: options.trimGuides ?? true,
      trimProfiles: options.trimProfiles ?? true,
      closed: options.closed ?? false,
      simplify: options.simplify ?? true,
      curvature,
      startMagnitude,
      endMagnitude
    }]);
    return await this.state();
  }
  async loftFaces(faces, options, revision) {
    const state = await this.assertRevision(revision);
    if (faces.length < 2) throw new Error("Face loft requires at least two ordered planar faces");
    const keys = faces.map((face) => `${face.bodyId}:${face.faceId}`);
    if (new Set(keys).size !== keys.length) throw new Error("Face loft references must be unique");
    if (new Set(faces.map((face) => face.bodyId)).size !== faces.length) {
      throw new Error("Face loft profiles must come from different source bodies");
    }
    requireTopologySelection(state, faces, "face");
    const bodies = new Map(state.bodies.map((body) => [body.id, body]));
    const invalidBodies = faces.filter((face) => !["Solid", "Sheet"].includes(bodies.get(face.bodyId).type));
    if (invalidBodies.length > 0) {
      throw new Error(`Face loft profiles must belong to current Solid or Sheet bodies: ${invalidBodies.map((face) => face.bodyId).join(", ")}`);
    }
    const nonPlanar = faces.filter((reference) => !bodies.get(reference.bodyId).faces.find((face) => face.id === reference.faceId).planar);
    if (nonPlanar.length > 0) {
      throw new Error(`Face loft currently requires planar profile faces: ${nonPlanar.map((face) => `${face.bodyId}:${face.faceId}`).join(", ")}`);
    }
    const guideIds = options.guideIds ?? [];
    if (new Set(guideIds).size !== guideIds.length) throw new Error("Face loft guide IDs must be unique");
    const invalidGuides = guideIds.filter((id) => state.bodies.find((body) => body.id === id)?.type !== "Wire");
    if (invalidGuides.length > 0) throw new Error(`Face loft guides must be current Wire bodies: ${invalidGuides.join(", ")}`);
    const startMagnitude = options.startMagnitude ?? 1;
    const endMagnitude = options.endMagnitude ?? 1;
    if (!Number.isFinite(startMagnitude) || startMagnitude <= 0 || !Number.isFinite(endMagnitude) || endMagnitude <= 0) {
      throw new Error("Face loft start and end magnitudes must be finite and positive");
    }
    const conditionNames = { natural: "Natural", unconstrained: "Unconstrained", clamped: "Clamped" };
    const startCondition = conditionNames[options.startCondition ?? "unconstrained"];
    const endCondition = conditionNames[options.endCondition ?? "unconstrained"];
    await this.runtime.mutate(nativeFunction`async function (Factory, Command, Curvature, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      const face = reference => {
        const view = find(reference.bodyId);
        if (view?.constructor?.name !== 'Solid' && view?.constructor?.name !== 'Sheet') {
          throw new Error('Face loft profile is no longer a Solid or Sheet');
        }
        const index = view.high.faces.versionIds.indexOf(reference.faceId);
        if (index < 0) throw new Error('Stale or unknown Face loft profile: ' + reference.bodyId + ':' + reference.faceId);
        return view.high.faces.get(index);
      };
      editor.selection.selected.removeAll();
      let failure;
      const command = new Command(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.faces = args.faces.map(face);
          if (args.guideIds.length > 0) {
            factory.guides = args.guideIds.map(id => {
              const guide = find(id);
              if (guide?.constructor?.name !== 'Wire') throw new Error('Face loft guide is no longer a Wire');
              return guide;
            });
          }
          factory.trimGuides = args.trimGuides;
          factory.closed = false;
          factory.simplify = args.simplify;
          factory.startCurvature = Curvature[args.startCondition];
          factory.endCurvature = Curvature[args.endCondition];
          factory.startMagnitude = args.startMagnitude;
          factory.endMagnitude = args.endMagnitude;
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["FaceLoftFactory", "LoftSurfaceCommand", "LoftCurvatureType"], [{
      faces,
      guideIds,
      trimGuides: options.trimGuides ?? true,
      simplify: options.simplify ?? true,
      startCondition,
      endCondition,
      startMagnitude,
      endMagnitude
    }]);
    return await this.state();
  }
  async patchRegions(regionIds, revision) {
    const state = await this.state();
    if (state.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${state.revision}`);
    }
    if (regionIds.length === 0) throw new Error("At least one Region ID is required");
    const uniqueIds = [...new Set(regionIds)];
    if (uniqueIds.length !== regionIds.length) throw new Error("Region IDs must be unique");
    const availableIds = new Set(state.regions.map((region) => region.id));
    const missing = uniqueIds.filter((id) => !availableIds.has(id));
    if (missing.length > 0) throw new Error(`Stale or unknown regions: ${missing.join(", ")}`);
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${commandStart("PatchCommand")}
      const wanted = new Set(args.regionIds);
      const regions = [];
      for (const [versionId, item] of nativeApi.geo.geometryModel) {
        if (!nativeApi.geo.automatics.has(versionId) || item.view?.constructor?.name !== 'SketchIsland') continue;
        for (let index = 0; index < (item.view.regions?.length ?? 0); index += 1) {
          const region = item.view.regions.get(index);
          if (region && wanted.has(String(region.versionId))) regions.push(region);
        }
      }
      const found = new Set(regions.map(region => String(region.versionId)));
      const missing = args.regionIds.filter(id => !found.has(id));
      if (missing.length > 0) throw new Error('Stale or unknown regions: ' + missing.join(', '));
      // Clear inside the command so a selected profile cannot start a follow-up move.
      editor.selection.selected.removeAll();
      factory.regions = regions;
      ${commandEnd}
    }`, ["PatchRegionFactory"], [{ regionIds: uniqueIds }]);
    return await this.state();
  }
  async patchClosedWires(ids, revision) {
    const state = await this.assertRevision(revision);
    if (ids.length === 0 || new Set(ids).size !== ids.length) {
      throw new Error("Closed-Wire patch IDs must be a nonempty unique list");
    }
    const current = new Map(state.bodies.map((body) => [body.id, body]));
    const missing = ids.filter((id) => !current.has(id));
    if (missing.length > 0) throw new Error(`Unknown current closed-Wire patch body IDs: ${missing.join(", ")}`);
    const invalid = ids.filter((id) => current.get(id).type !== "Wire");
    if (invalid.length > 0) throw new Error(`Closed-Wire patching requires current Wire bodies: ${invalid.join(", ")}`);
    const closure = await this.runtime.read(nativeFunction`function (ids) {
      const wanted = new Set(ids);
      const result = [];
      for (const [versionId, item] of nativeApi.geo.geometryModel) {
        const id = nativeApi.db.lookupStableId(versionId);
        if (!wanted.has(id)) continue;
        if (item.view?.constructor?.name !== 'Wire') throw new Error('Closed-Wire patch source is no longer a Wire: ' + id);
        result.push({ id, closed: Boolean(item.model?.IsClosed?.()) });
      }
      return result;
    }`, [ids]);
    await this.assertRevision(revision);
    const closureById = new Map(closure.map((item) => [item.id, item.closed]));
    const unresolved = ids.filter((id) => !closureById.has(id));
    if (unresolved.length > 0) throw new Error(`Closed-Wire patch sources changed while being inspected: ${unresolved.join(", ")}`);
    const open2 = ids.filter((id) => closureById.get(id) !== true);
    if (open2.length > 0) throw new Error(`Surface patching requires closed Wire bodies: ${open2.join(", ")}`);
    await this.runtime.mutate(nativeFunction`async function (Factory, Command, args) {
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      const findWire = id => {
        for (const [versionId, item] of nativeApi.geo.geometryModel) {
          if (nativeApi.db.lookupStableId(versionId) !== id) continue;
          if (item.view?.constructor?.name !== 'Wire' || !item.model?.IsClosed?.()) {
            throw new Error('Surface patch source must remain a closed Wire: ' + id);
          }
          return item.view;
        }
        throw new Error('Surface patch source is missing: ' + id);
      };
      let failure;
      const command = new Command(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const curves = args.ids.map(findWire);
          const factory = new Factory(editor).resource(this);
          factory.curves = curves;
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["PatchHoleInWireFactory", "PatchHoleInCurveCommand"], [{ ids }]);
    return await this.state();
  }
  async bridgeSurface(first, second, widthMm, softness, revision) {
    const state = await this.state();
    if (state.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${state.revision}`);
    }
    if (!Number.isFinite(widthMm) || widthMm <= 0) throw new Error("Surface Bridge width must be positive");
    if (!Number.isFinite(softness) || softness <= 0) throw new Error("Surface Bridge softness must be positive");
    if ([...first.pickPointMm, ...second.pickPointMm].some((value) => !Number.isFinite(value))) {
      throw new Error("Surface Bridge pick points must contain finite coordinates");
    }
    if (first.bodyId === second.bodyId) throw new Error("Surface Bridge requires faces from two different Sheet bodies");
    const references = [first, second];
    const invalid = references.filter((reference) => {
      const body = state.bodies.find((candidate) => candidate.id === reference.bodyId);
      return body?.type !== "Sheet" || !body.faceIds.includes(reference.faceId);
    });
    if (invalid.length > 0) {
      throw new Error(`Surface Bridge requires current Sheet faces; stale or unknown: ${invalid.map((reference) => `${reference.bodyId}:${reference.faceId}`).join(", ")}`);
    }
    await this.runtime.mutate(nativeFunction`async function (Factory, Vector, BlendShape, BlendTrim, args) {
      ${findView}
      ${commandStart("BridgeSurfaceCommand")}
      const face = ref => {
        const view = find(ref.bodyId);
        if (view.constructor.name !== 'Sheet') throw new Error('Surface Bridge inputs must be Sheet bodies');
        const index = view.high.faces.versionIds.indexOf(ref.faceId);
        if (index < 0) throw new Error('Stale or unknown Sheet face: ' + ref.faceId);
        return view.high.faces.get(index);
      };
      factory.shape = BlendShape.G2;
      factory.trimBlend = BlendTrim.Both;
      factory.trimWalls = true;
      factory.propagate = true;
      factory.width = args.width;
      factory.softness = args.softness;
      factory.push(face(args.faces[0]), false, new Vector(...args.pickPoints[0]));
      factory.push(face(args.faces[1]), false, new Vector(...args.pickPoints[1]));
      ${commandEnd}
    }`, ["BridgeSurfaceWithPreviewFactory", "Vector3", "BlendShape", "BlendTrim"], [{
      faces: references.map(({ bodyId, faceId }) => ({ bodyId, faceId })),
      pickPoints: references.map(({ pickPointMm }) => toMeters(pickPointMm)),
      width: millimetersToMeters(widthMm),
      softness
    }]);
    return await this.state();
  }
  async joinSheets(ids, revision) {
    const state = await this.state();
    if (state.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${state.revision}`);
    }
    if (ids.length < 2) throw new Error("At least two Sheet IDs are required");
    const uniqueIds = [...new Set(ids)];
    if (uniqueIds.length !== ids.length) throw new Error("Sheet IDs must be unique");
    const invalid = uniqueIds.filter((id) => state.bodies.find((body) => body.id === id)?.type !== "Sheet");
    if (invalid.length > 0) throw new Error(`Join requires current Sheet bodies: ${invalid.join(", ")}`);
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${findView}
      ${commandStart("JoinSheetsCommand")}
      factory.sheets = args.ids.map(id => {
        const sheet = find(id);
        if (sheet.constructor.name !== 'Sheet') throw new Error('Join inputs must be Sheet bodies');
        return sheet;
      });
      ${commandEnd}
    }`, ["JoinSheetsFactory"], [{ ids: uniqueIds }]);
    return await this.state();
  }
  async createConstrainedSurface(pointsMm, normals, options, revision) {
    await this.assertRevision(revision);
    if (pointsMm.length < 4) throw new Error("Constrained surface requires at least four points");
    if (normals.length !== pointsMm.length) throw new Error("Constrained surface requires one normal per point");
    if (new Set(pointsMm.map((point) => point.join(","))).size < 4) {
      throw new Error("Constrained surface requires at least four distinct points");
    }
    const normalizedNormals = normals.map((normal) => {
      const length = Math.hypot(...normal);
      if (!Number.isFinite(length) || length === 0) throw new Error("Each constrained-surface normal must be nonzero");
      return normal.map((value) => value / length);
    });
    const toleranceMm = options.toleranceMm ?? 0.01;
    if (!Number.isFinite(toleranceMm) || toleranceMm <= 0) throw new Error("Constrained-surface tolerance must be positive");
    const angularToleranceDegrees = options.angularToleranceDegrees ?? 5;
    if (!Number.isFinite(angularToleranceDegrees) || angularToleranceDegrees <= 0 || angularToleranceDegrees > 90) {
      throw new Error("Constrained-surface angular tolerance must be greater than zero and at most 90 degrees");
    }
    const optimizationName = options.optimization === "smoothness" ? "Smoothness" : "Performance";
    await this.runtime.mutate(`async function (Factory, Vector, ConstrainedSurfaceOptimizationType, args) {
      ${commandStart("ConstrainedSurfaceCommand")}
      factory.points = args.points.map(point => new Vector(...point));
      factory.normals = args.normals.map(normal => new Vector(...normal));
      factory.tolerance = args.tolerance;
      factory.angularToleranceDegrees = args.angularToleranceDegrees;
      factory.optimize = ConstrainedSurfaceOptimizationType[args.optimizationName];
      ${commandEnd}
    }`, ["ConstrainedSurfaceFactory", "Vector3", "ConstrainedSurfaceOptimizationType"], [{
      points: pointsMm.map(toMeters),
      normals: normalizedNormals,
      tolerance: millimetersToMeters(toleranceMm),
      angularToleranceDegrees,
      optimizationName
    }]);
    return await this.state();
  }
  async extractFaces(faces, revision) {
    const state = await this.state();
    if (state.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${state.revision}`);
    }
    if (faces.length === 0) throw new Error("At least one face reference is required");
    const keys = faces.map((face) => `${face.bodyId}:${face.faceId}`);
    if (new Set(keys).size !== keys.length) throw new Error("Face references must be unique");
    const invalid = faces.filter((reference) => !state.bodies.find((body) => body.id === reference.bodyId)?.faceIds.includes(reference.faceId));
    if (invalid.length > 0) {
      throw new Error(`Stale or unknown faces: ${invalid.map((face) => `${face.bodyId}:${face.faceId}`).join(", ")}`);
    }
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${findView}
      ${commandStart("CreateSolidFromFacesCommand")}
      factory.faces = args.faces.map(ref => {
        const view = find(ref.bodyId);
        const index = view.high.faces.versionIds.indexOf(ref.faceId);
        if (index < 0) throw new Error('Stale or unknown face: ' + ref.faceId);
        return view.high.faces.get(index);
      });
      ${commandEnd}
    }`, ["CreateSheetFromFacesFactory"], [{ faces }]);
    return await this.state();
  }
  async unwrapFace(face, revision) {
    const state = await this.assertRevision(revision);
    requireTopologySelection(state, [face], "face");
    const descriptor = state.bodies.find((body) => body.id === face.bodyId).faces.find((candidate) => candidate.id === face.faceId);
    if (descriptor.surfaceType !== "Cylinder") {
      throw new Error(`Exact face unwrapping requires an analytic Cylinder face: ${face.bodyId}:${face.faceId}`);
    }
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new this.commands.GroupSelectedCommand(this);
      command.remember = false;
      command.execute = async function () {
        try {
          const view = find(args.face.bodyId);
          const index = view.high.faces.versionIds.indexOf(args.face.faceId);
          if (index < 0) throw new Error('Stale or unknown face: ' + args.face.faceId);
          const selectedFaces = [view.high.faces.get(index)];
          const factory = new Factory(editor).resource(this);
          factory.faces = selectedFaces;
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["UnwrapFactory"], [{ face }]);
    return await this.state();
  }
  async analyzeConeDevelopment(face, revision) {
    const state = await this.assertRevision(revision);
    requireTopologySelection(state, [face], "face");
    const body = state.bodies.find((candidate) => candidate.id === face.bodyId);
    if (body.type !== "Solid" && body.type !== "Sheet") {
      throw new Error(`Cone development requires a current Solid or Sheet body: ${face.bodyId}`);
    }
    const descriptor = body.faces.find((candidate) => candidate.id === face.faceId);
    if (descriptor.surfaceType !== "Cone") {
      throw new Error(`Cone development requires a current native Cone face: ${face.bodyId}:${face.faceId}`);
    }
    if (descriptor.axisOriginMm === null || descriptor.axisDirection === null || descriptor.coneBasisRadiusMm === void 0 || descriptor.coneSemiAngleRad === void 0) {
      throw new Error(`Cone face is missing exact native basis parameters: ${face.bodyId}:${face.faceId}`);
    }
    const boundaryEdges = body.edges.filter((edge) => descriptor.edgeIds.includes(edge.id) && edge.faceIds.includes(face.faceId));
    const circularEdges = boundaryEdges.filter((edge) => edge.circle && edge.curveType === "Circle");
    const seamEdges = boundaryEdges.filter((edge) => edge.line && edge.curveType === "Line");
    if (boundaryEdges.length !== 3 || circularEdges.length !== 2 || seamEdges.length !== 1) {
      throw new Error("Cone development currently requires one complete frustum face bounded by two full circles and one straight seam");
    }
    const development = calculateConeDevelopment({
      basisRadiusMm: descriptor.coneBasisRadiusMm,
      semiAngleRad: descriptor.coneSemiAngleRad,
      axisOriginMm: descriptor.axisOriginMm,
      axisDirection: descriptor.axisDirection,
      circularBoundaries: circularEdges.map((edge) => ({ pointOnCircleMm: edge.centerMm, circumferenceMm: edge.lengthMm }))
    });
    const seamSlantLengthMm = seamEdges[0].lengthMm;
    if (Math.abs(seamSlantLengthMm - development.slantLengthMm) > 0.01) {
      throw new Error("Cone development seam length does not match the exact frustum slant length");
    }
    return {
      documentToken: state.documentToken,
      revision: state.revision,
      measurementSource: "native-brep",
      bodyId: face.bodyId,
      faceId: face.faceId,
      boundaryRadiusMm: circularEdges.map((edge) => edge.lengthMm / (2 * Math.PI)).sort((first, second) => first - second),
      development
    };
  }
  async createConeDevelopment(face, originMm, revision) {
    if (originMm.some((value) => !Number.isFinite(value))) throw new Error("Cone development placement origin must be finite");
    const initial = await this.assertRevision(revision);
    const analysis = await this.analyzeConeDevelopment(face, revision);
    const descriptor = initial.bodies.find((body) => body.id === face.bodyId).faces.find((candidate) => candidate.id === face.faceId);
    const plan = planConeDevelopmentCurves(originMm, analysis.development);
    const sourceProperties = await this.measureFaceProperties([face], revision);
    const sourceAreaMm2 = sourceProperties.faces[0].areaMm2;
    const expectedAreaMm2 = Math.PI * (analysis.boundaryRadiusMm[0] + analysis.boundaryRadiusMm[1]) * analysis.development.slantLengthMm;
    if (Math.abs(sourceAreaMm2 - expectedAreaMm2) > Math.max(0.01, expectedAreaMm2 * 1e-6)) {
      throw new Error("Native cone face area does not match the full-frustum lateral area; no development geometry was created");
    }
    const originalBodies = new Map(initial.bodies.map((body) => [body.id, JSON.stringify(body)]));
    let state = initial;
    const createdWireIds = [];
    const assertOriginalBodiesUnchanged = (next) => {
      if (next.documentToken !== initial.documentToken) throw new Error("Plasticity document changed during cone development; inspect the partial result before continuing");
      for (const [id, snapshot] of originalBodies) {
        const current = next.bodies.find((body) => body.id === id);
        if (!current || JSON.stringify(current) !== snapshot) {
          throw new Error(`An original CAD body changed during cone development: ${id}; inspect the partial result before continuing`);
        }
      }
    };
    const createCurve = async (operation) => {
      const before = state;
      const next = await operation;
      assertOriginalBodiesUnchanged(next);
      if (next.undoDepth !== before.undoDepth + 1) {
        throw new Error("Cone development curve did not create exactly one history step; inspect the partial result before continuing");
      }
      const beforeIds = new Set(before.bodies.map((body) => body.id));
      const additions = next.bodies.filter((body) => !beforeIds.has(body.id));
      if (additions.length !== 1 || additions[0].type !== "Wire") {
        throw new Error("Cone development expected one new native Wire per curve; inspect the partial result before continuing");
      }
      if (createdWireIds.some((id) => !next.bodies.some((body) => body.id === id))) {
        throw new Error("A previously created cone development curve disappeared; inspect the partial result before continuing");
      }
      createdWireIds.push(additions[0].id);
      state = next;
      return additions[0].id;
    };
    for (const arc of plan.arcs) {
      await createCurve(this.createCenterArc(arc.centerMm, arc.radiusMm, arc.startAngleDegrees, arc.sweepAngleDegrees, state.revision, plan.normal, plan.xDirection));
    }
    for (const [start, end] of plan.radialSegments) {
      await createCurve(this.createPolyline([start, end], false, state.revision));
    }
    const beforeJoin = state;
    const joined = await this.joinCurves(createdWireIds, beforeJoin.revision);
    assertOriginalBodiesUnchanged(joined);
    if (joined.undoDepth !== beforeJoin.undoDepth + 1) throw new Error("Cone development join did not create exactly one history step; inspect the partial result before continuing");
    const joinedWires = joined.bodies.filter((body) => !originalBodies.has(body.id));
    if (joinedWires.length !== 1 || joinedWires[0].type !== "Wire") {
      throw new Error("Native curve join did not produce exactly one development Wire; inspect the partial result before continuing");
    }
    const profileWireId = joinedWires[0].id;
    state = joined;
    const beforePatch = state;
    const patched = await this.patchClosedWires([profileWireId], beforePatch.revision);
    assertOriginalBodiesUnchanged(patched);
    if (patched.undoDepth !== beforePatch.undoDepth + 1) throw new Error("Cone development patch did not create exactly one history step; inspect the partial result before continuing");
    const developmentBodies = patched.bodies.filter((body) => !originalBodies.has(body.id));
    const retainedWire = developmentBodies.find((body) => body.id === profileWireId && body.type === "Wire");
    const sheet = developmentBodies.filter((body) => body.type === "Sheet");
    if (!retainedWire || sheet.length !== 1) throw new Error("Native Wire patch did not preserve one profile and create exactly one Sheet; inspect the partial result before continuing");
    const sheetBody = sheet[0];
    if (sheetBody.faces.length !== 1 || !sheetBody.faces[0].planar || sheetBody.faces[0].edgeIds.length !== 4) {
      throw new Error("Cone development Sheet is not one planar four-edge face; inspect the partial result before continuing");
    }
    const sheetEdges = sheetBody.edges.filter((edge) => sheetBody.faces[0].edgeIds.includes(edge.id));
    const circularLengths = sheetEdges.filter((edge) => edge.circle).map((edge) => edge.lengthMm).sort((first, second) => first - second);
    const lineLengths = sheetEdges.filter((edge) => edge.line).map((edge) => edge.lengthMm).sort((first, second) => first - second);
    const expectedCircularLengths = [
      analysis.development.innerRadiusMm * analysis.development.includedAngleRad,
      analysis.development.outerRadiusMm * analysis.development.includedAngleRad
    ].sort((first, second) => first - second);
    if (sheetEdges.length !== 4 || circularLengths.length !== 2 || lineLengths.length !== 2 || circularLengths.some((length, index) => Math.abs(length - expectedCircularLengths[index]) > 0.01) || lineLengths.some((length) => Math.abs(length - analysis.development.slantLengthMm) > 0.01)) {
      throw new Error("Cone development Sheet boundaries do not match the exact annular-sector profile; inspect the partial result before continuing");
    }
    const validation = await this.validateBodies([sheetBody.id], patched.revision);
    if (!validation.bodies[0].nativeValid) throw new Error("Cone development Sheet failed Plasticity native validation; inspect the result before continuing");
    const sheetProperties = await this.measureFaceProperties([{ bodyId: sheetBody.id, faceId: sheetBody.faces[0].id }], patched.revision);
    const sheetAreaMm2 = sheetProperties.faces[0].areaMm2;
    if (Math.abs(sheetAreaMm2 - expectedAreaMm2) > Math.max(0.01, expectedAreaMm2 * 1e-6)) {
      throw new Error("Developed Sheet area does not match the source conical face; inspect the result before continuing");
    }
    const finalState = await this.assertRevision(patched.revision);
    assertOriginalBodiesUnchanged(finalState);
    if (JSON.stringify(finalState.bodies.find((body) => body.id === sheetBody.id)) !== JSON.stringify(sheetBody)) {
      throw new Error("Development Sheet changed during validation; inspect the result before continuing");
    }
    return {
      documentToken: finalState.documentToken,
      revision: finalState.revision,
      measurementSource: "native-brep",
      sourceFace: face,
      profileWireId,
      sheetBodyId: sheetBody.id,
      originMm,
      boundaryRadiusMm: analysis.boundaryRadiusMm,
      development: analysis.development,
      sourceAreaMm2,
      sheetAreaMm2,
      sheetBoundaryLengthsMm: sheetEdges.map((edge) => edge.lengthMm).sort((first, second) => first - second),
      validation: validation.bodies[0],
      historySteps: finalState.undoDepth - initial.undoDepth
    };
  }
  async deformBodiesBetweenFaces(ids, sourceFace, targetFace, options, revision) {
    const state = await this.assertRevision(revision);
    if (ids.length === 0 || new Set(ids).size !== ids.length) {
      throw new Error("Deformation body IDs must be a nonempty unique list");
    }
    const current = new Map(state.bodies.map((body) => [body.id, body]));
    const missing = ids.filter((id) => !current.has(id));
    if (missing.length > 0) throw new Error(`Unknown current deformation body IDs: ${missing.join(", ")}`);
    const invalid = ids.filter((id) => !["Solid", "Sheet"].includes(current.get(id).type));
    if (invalid.length > 0) throw new Error(`Face deformation requires current Solid or Sheet bodies: ${invalid.join(", ")}`);
    if (sourceFace.bodyId === targetFace.bodyId && sourceFace.faceId === targetFace.faceId) {
      throw new Error("Source and target deformation faces must be different");
    }
    requireTopologySelection(state, [sourceFace, targetFace], "face");
    const referenceBodyIds = /* @__PURE__ */ new Set([sourceFace.bodyId, targetFace.bodyId]);
    const overlapping = ids.filter((id) => referenceBodyIds.has(id));
    if (overlapping.length > 0) {
      throw new Error(`Deformation bodies must be separate from source and target face bodies: ${overlapping.join(", ")}`);
    }
    for (const [name, value] of Object.entries({
      scaleU: options.scaleU,
      scaleV: options.scaleV,
      scaleNormal: options.scaleNormal
    })) {
      if (!Number.isFinite(value) || value <= 0 || value > 1e3) {
        throw new Error(`${name} must be positive and at most 1000`);
      }
    }
    await this.runtime.mutate(nativeFunction`async function (Factory, Command, args) {
      ${findView}
      const findFace = ref => {
        const view = find(ref.bodyId);
        const index = view.high.faces.versionIds.indexOf(ref.faceId);
        if (index < 0) throw new Error('Stale or unknown face: ' + ref.faceId);
        return view.high.faces.get(index);
      };
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.faces = args.ids.flatMap(id => {
            const view = find(id);
            if (view.constructor.name !== 'Solid' && view.constructor.name !== 'Sheet') {
              throw new Error('Face deformation inputs must remain Solid or Sheet bodies');
            }
            return Array.from({ length: view.high.faces.length }, (_, index) => view.high.faces.get(index));
          });
          nativeApi.setDeformationFaces(factory, findFace(args.sourceFace), findFace(args.targetFace));
          factory.keepTools = true;
          factory.scaleU = args.options.scaleU;
          factory.scaleV = args.options.scaleV;
          factory.scaleNormal = args.options.scaleNormal;
          factory.flipUV = args.options.flipUV;
          factory.flipNormal = args.options.flipNormal;
          factory.mirror = args.options.mirror;
          factory.offsetU = 0;
          factory.offsetV = 0;
          factory.offsetNormal = 0;
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["DeformFaceFactory", "DeformFaceCommand"], [{ ids, sourceFace, targetFace, options }]);
    return await this.state();
  }
  async deformCurvesBetweenFaces(ids, sourceFace, targetFace, options, revision) {
    const state = await this.assertRevision(revision);
    if (ids.length === 0 || new Set(ids).size !== ids.length) {
      throw new Error("Deformation curve IDs must be a nonempty unique list");
    }
    const current = new Map(state.bodies.map((body) => [body.id, body]));
    const missing = ids.filter((id) => !current.has(id));
    if (missing.length > 0) throw new Error(`Unknown current deformation curve IDs: ${missing.join(", ")}`);
    const invalid = ids.filter((id) => current.get(id).type !== "Wire");
    if (invalid.length > 0) throw new Error(`Curve deformation requires current Wire bodies: ${invalid.join(", ")}`);
    if (sourceFace.bodyId === targetFace.bodyId && sourceFace.faceId === targetFace.faceId) {
      throw new Error("Source and target deformation faces must be different");
    }
    requireTopologySelection(state, [sourceFace, targetFace], "face");
    const referenceBodyIds = /* @__PURE__ */ new Set([sourceFace.bodyId, targetFace.bodyId]);
    const overlapping = ids.filter((id) => referenceBodyIds.has(id));
    if (overlapping.length > 0) {
      throw new Error(`Deformation curves must be separate from source and target face bodies: ${overlapping.join(", ")}`);
    }
    for (const [name, value] of Object.entries({
      scaleU: options.scaleU,
      scaleV: options.scaleV,
      scaleNormal: options.scaleNormal
    })) {
      if (!Number.isFinite(value) || value <= 0 || value > 1e3) {
        throw new Error(`${name} must be positive and at most 1000`);
      }
    }
    await this.runtime.mutate(nativeFunction`async function (Factory, Command, args) {
      ${findView}
      const findFace = ref => {
        const view = find(ref.bodyId);
        const index = view.high.faces.versionIds.indexOf(ref.faceId);
        if (index < 0) throw new Error('Stale or unknown face: ' + ref.faceId);
        return view.high.faces.get(index);
      };
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.curves = args.ids.map(id => {
            const view = find(id);
            if (view.constructor.name !== 'Wire') throw new Error('Curve deformation inputs must remain Wire bodies');
            return view;
          });
          nativeApi.setDeformationFaces(factory, findFace(args.sourceFace), findFace(args.targetFace));
          factory.keepTools = true;
          factory.scaleU = args.options.scaleU;
          factory.scaleV = args.options.scaleV;
          factory.scaleNormal = args.options.scaleNormal;
          factory.flipUV = args.options.flipUV;
          factory.flipNormal = args.options.flipNormal;
          factory.mirror = args.options.mirror;
          factory.offsetU = 0;
          factory.offsetV = 0;
          factory.offsetNormal = 0;
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["DeformCurveFactory", "DeformCurveCommand"], [{ ids, sourceFace, targetFace, options }]);
    return await this.state();
  }
  async extractEdges(edges, revision) {
    const state = await this.state();
    if (state.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${state.revision}`);
    }
    if (edges.length === 0) throw new Error("At least one edge reference is required");
    const keys = edges.map((edge) => `${edge.bodyId}:${edge.edgeId}`);
    if (new Set(keys).size !== keys.length) throw new Error("Edge references must be unique");
    const invalid = edges.filter((reference) => !state.bodies.find((body) => body.id === reference.bodyId)?.edgeIds.includes(reference.edgeId));
    if (invalid.length > 0) {
      throw new Error(`Stale or unknown edges: ${invalid.map((edge) => `${edge.bodyId}:${edge.edgeId}`).join(", ")}`);
    }
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${findView}
      ${commandStart("DuplicateEdgeAndProjectCommand")}
      factory.edges = args.edges.map(ref => {
        const view = find(ref.bodyId);
        const index = view.high.edges.versionIds.indexOf(ref.edgeId);
        if (index < 0) throw new Error('Stale or unknown edge: ' + ref.edgeId);
        return view.high.edges.get(index);
      });
      ${commandEnd}
    }`, ["CreateCurveFromEdgesFactory"], [{ edges }]);
    return await this.state();
  }
  async unjoinFaces(faces, revision) {
    const state = await this.state();
    if (state.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${state.revision}`);
    }
    if (faces.length === 0) throw new Error("At least one face reference is required");
    const keys = faces.map((face) => `${face.bodyId}:${face.faceId}`);
    if (new Set(keys).size !== keys.length) throw new Error("Face references must be unique");
    const invalid = faces.filter((reference) => !state.bodies.find((body) => body.id === reference.bodyId)?.faceIds.includes(reference.faceId));
    if (invalid.length > 0) {
      throw new Error(`Stale or unknown faces: ${invalid.map((face) => `${face.bodyId}:${face.faceId}`).join(", ")}`);
    }
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${findView}
      ${commandStart("UnjoinFacesCommand")}
      factory.faces = args.faces.map(ref => {
        const view = find(ref.bodyId);
        const index = view.high.faces.versionIds.indexOf(ref.faceId);
        if (index < 0) throw new Error('Stale or unknown face: ' + ref.faceId);
        return view.high.faces.get(index);
      });
      ${commandEnd}
    }`, ["UnjoinFacesFactory"], [{ faces }]);
    return await this.state();
  }
  async insertSheet(targetSheetId, edgeIds, fillSheetId, revision) {
    const state = await this.assertRevision(revision);
    if (targetSheetId === fillSheetId) throw new Error("Sheet insertion requires two different Sheet bodies");
    const target = state.bodies.find((body) => body.id === targetSheetId);
    const fill = state.bodies.find((body) => body.id === fillSheetId);
    if (target?.type !== "Sheet") throw new Error(`Sheet insertion requires a current target Sheet body: ${targetSheetId}`);
    if (fill?.type !== "Sheet") throw new Error(`Sheet insertion requires a current fill Sheet body: ${fillSheetId}`);
    if (edgeIds.length === 0) throw new Error("Sheet insertion requires at least one target boundary edge");
    const uniqueIds = [...new Set(edgeIds)];
    if (uniqueIds.length !== edgeIds.length) throw new Error("Sheet insertion edge IDs must be unique");
    const selected = uniqueIds.map((edgeId) => target.edges.find((edge) => edge.id === edgeId));
    const missing = uniqueIds.filter((_edgeId, index) => !selected[index]);
    if (missing.length > 0) throw new Error(`Stale or unknown target Sheet edges: ${missing.join(", ")}`);
    const nonBoundary = selected.filter((edge) => edge.faceIds.length !== 1).map((edge) => edge.id);
    if (nonBoundary.length > 0) throw new Error(`Sheet insertion requires target boundary edges: ${nonBoundary.join(", ")}`);
    await this.runtime.mutate(nativeFunction`async function (Factory, Command, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          const target = find(args.targetSheetId);
          const fill = find(args.fillSheetId);
          if (target.constructor.name !== 'Sheet' || fill.constructor.name !== 'Sheet') {
            throw new Error('Sheet insertion inputs must remain Sheet bodies');
          }
          factory.sheet = target;
          factory.edges = args.edgeIds.map(id => {
            const index = target.high.edges.versionIds.indexOf(id);
            if (index < 0) throw new Error('Stale or unknown target Sheet edge: ' + id);
            return target.high.edges.get(index);
          });
          factory.fillSheet = fill;
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["InsertSheetFactory", "InsertSheetCommand"], [{ targetSheetId, edgeIds: uniqueIds, fillSheetId }]);
    return await this.state();
  }
  async unjoinShells(ids, revision) {
    const state = await this.assertRevision(revision);
    if (ids.length === 0 || new Set(ids).size !== ids.length) {
      throw new Error("Shell body IDs must be a nonempty unique list");
    }
    const current = new Map(state.bodies.map((body) => [body.id, body]));
    const missing = ids.filter((id) => !current.has(id));
    if (missing.length > 0) throw new Error(`Unknown current body IDs: ${missing.join(", ")}`);
    const invalid = ids.filter((id) => !["Solid", "Sheet"].includes(current.get(id).type));
    if (invalid.length > 0) throw new Error(`Shell unjoin requires current Solid or Sheet bodies: ${invalid.join(", ")}`);
    const singleFace = ids.filter((id) => current.get(id).faceIds.length < 2);
    if (singleFace.length > 0) throw new Error(`Shell unjoin requires bodies with at least two faces: ${singleFace.join(", ")}`);
    await this.runtime.mutate(nativeFunction`async function (Factory, SheetFactory, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new this.commands.UnjoinShellsCommand(this);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = nativeApi.createUnjoinFactory(Factory, SheetFactory, args.ids.map(find)).resource(this);
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["UnjoinShellsFactory", "CreateSheetFromFacesFactory"], [{ ids }]);
    return await this.state();
  }
  async createSolidFromSheet(id, revision) {
    const state = await this.state();
    if (state.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${state.revision}`);
    }
    if (state.bodies.find((body) => body.id === id)?.type !== "Sheet") {
      throw new Error(`Solid creation requires a current Sheet body: ${id}`);
    }
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${findView}
      ${commandStart("CreateSolidFromFacesCommand")}
      const view = find(args.id);
      if (view.constructor.name !== 'Sheet') throw new Error('Solid creation input must be a Sheet body');
      factory.shell = view;
      factory.faces = Array.from({ length: view.high.faces.length }, (_, index) => view.high.faces.get(index));
      ${commandEnd}
    }`, ["CreateSolidFromFacesFactory"], [{ id }]);
    return await this.state();
  }
  async deleteFaces(faces, revision) {
    const state = await this.state();
    if (state.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${state.revision}`);
    }
    if (faces.length === 0) throw new Error("At least one face reference is required");
    const keys = faces.map((face) => `${face.bodyId}:${face.faceId}`);
    if (new Set(keys).size !== keys.length) throw new Error("Face references must be unique");
    const invalid = faces.filter((reference) => !state.bodies.find((body) => body.id === reference.bodyId)?.faceIds.includes(reference.faceId));
    if (invalid.length > 0) {
      throw new Error(`Stale or unknown faces: ${invalid.map((face) => `${face.bodyId}:${face.faceId}`).join(", ")}`);
    }
    await this.runtime.mutate(nativeFunction`async function (Command, Factory, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(this);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.faces = args.faces.map(ref => {
            const view = find(ref.bodyId);
            const index = view.high.faces.versionIds.indexOf(ref.faceId);
            if (index < 0) throw new Error('Stale or unknown face: ' + ref.faceId);
            return view.high.faces.get(index);
          });
          return await factory.commit();
        } catch (error) {
          failure = error;
          throw error;
        }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["DeleteFaceCommand", "DeleteFaceFactory"], [{ faces }]);
    return await this.state();
  }
  async dissolveFaces(faces, revision) {
    const state = await this.state();
    if (state.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${state.revision}`);
    }
    if (faces.length === 0) throw new Error("At least one face reference is required");
    const keys = faces.map((face) => `${face.bodyId}:${face.faceId}`);
    if (new Set(keys).size !== keys.length) throw new Error("Face references must be unique");
    const invalid = faces.filter((reference) => !state.bodies.find((body) => body.id === reference.bodyId)?.faceIds.includes(reference.faceId));
    if (invalid.length > 0) {
      throw new Error(`Stale or unknown faces: ${invalid.map((face) => `${face.bodyId}:${face.faceId}`).join(", ")}`);
    }
    await this.runtime.mutate(nativeFunction`async function (Command, Factory, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(this);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.faces = args.faces.map(ref => {
            const view = find(ref.bodyId);
            const index = view.high.faces.versionIds.indexOf(ref.faceId);
            if (index < 0) throw new Error('Stale or unknown face: ' + ref.faceId);
            return view.high.faces.get(index);
          });
          return await factory.commit();
        } catch (error) {
          failure = error;
          throw error;
        }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["DissolveFaceCommand", "DissolveFaceFactory"], [{ faces }]);
    return await this.state();
  }
  async patchSheetHole(id, edgeIds, revision) {
    const state = await this.state();
    if (state.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${state.revision}`);
    }
    const sheet = state.bodies.find((body) => body.id === id);
    if (sheet?.type !== "Sheet") throw new Error(`Hole patch requires a current Sheet body: ${id}`);
    if (edgeIds.length < 3) throw new Error("Sheet-hole patch requires at least three boundary edges");
    const uniqueIds = [...new Set(edgeIds)];
    if (uniqueIds.length !== edgeIds.length) throw new Error("Sheet-hole edge IDs must be unique");
    const selected = uniqueIds.map((edgeId) => sheet.edges.find((edge) => edge.id === edgeId));
    const missing = uniqueIds.filter((_edgeId, index) => !selected[index]);
    if (missing.length > 0) throw new Error(`Stale or unknown Sheet edges: ${missing.join(", ")}`);
    const nonBoundary = selected.filter((edge) => edge.faceIds.length !== 1).map((edge) => edge.id);
    if (nonBoundary.length > 0) throw new Error(`Hole patch requires boundary edges: ${nonBoundary.join(", ")}`);
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${findView}
      ${commandStart("PatchCommand")}
      const view = find(args.id);
      if (view.constructor.name !== 'Sheet') throw new Error('Hole patch input must be a Sheet body');
      factory.sheet = view;
      factory.edges = args.edgeIds.map(id => {
        const index = view.high.edges.versionIds.indexOf(id);
        if (index < 0) throw new Error('Stale or unknown Sheet edge: ' + id);
        return view.high.edges.get(index);
      });
      ${commandEnd}
    }`, ["PatchHoleInSheetFactory"], [{ id, edgeIds: uniqueIds }]);
    return await this.state();
  }
  async capSheetHoles(ids, revision) {
    const state = await this.state();
    if (state.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${state.revision}`);
    }
    if (ids.length === 0) throw new Error("At least one Sheet ID is required");
    const uniqueIds = [...new Set(ids)];
    if (uniqueIds.length !== ids.length) throw new Error("Sheet IDs must be unique");
    const invalid = uniqueIds.filter((id) => state.bodies.find((body) => body.id === id)?.type !== "Sheet");
    if (invalid.length > 0) throw new Error(`Hole capping requires current Sheet bodies: ${invalid.join(", ")}`);
    await this.runtime.mutate(nativeFunction`async function (Command, Factory, args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(this);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.sheets = args.ids.map(find);
          return await factory.commit();
        } catch (error) {
          failure = error;
          throw error;
        }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["PatchHolesInSheetCommand", "CapHolesInSheetFactory"], [{ ids: uniqueIds }]);
    return await this.state();
  }
  async extendSheetEdges(id, edgeIds, distanceMm, revision) {
    const state = await this.state();
    if (state.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${state.revision}`);
    }
    const sheet = state.bodies.find((body) => body.id === id);
    if (sheet?.type !== "Sheet") throw new Error(`Sheet extension requires a current Sheet body: ${id}`);
    if (edgeIds.length === 0) throw new Error("Sheet extension requires at least one boundary edge");
    const uniqueIds = [...new Set(edgeIds)];
    if (uniqueIds.length !== edgeIds.length) throw new Error("Sheet extension edge IDs must be unique");
    if (!Number.isFinite(distanceMm) || distanceMm <= 0) throw new Error("Sheet extension distance must be positive");
    const selected = uniqueIds.map((edgeId) => sheet.edges.find((edge) => edge.id === edgeId));
    const missing = uniqueIds.filter((_edgeId, index) => !selected[index]);
    if (missing.length > 0) throw new Error(`Stale or unknown Sheet edges: ${missing.join(", ")}`);
    const nonBoundary = selected.filter((edge) => edge.faceIds.length !== 1).map((edge) => edge.id);
    if (nonBoundary.length > 0) throw new Error(`Sheet extension requires boundary edges: ${nonBoundary.join(", ")}`);
    await this.runtime.mutate(nativeFunction`async function (Factory, ExtensionShape, BodyExtensionType, ExtensionLimit, args) {
      ${findView}
      ${commandStart("ExtendSheetCommand")}
      const view = find(args.id);
      if (view.constructor.name !== 'Sheet') throw new Error('Sheet extension input must be a Sheet body');
      factory.edges = args.edgeIds.map(id => {
        const index = view.high.edges.versionIds.indexOf(id);
        if (index < 0) throw new Error('Stale or unknown Sheet edge: ' + id);
        return view.high.edges.get(index);
      });
      factory.distance = args.distance;
      factory.shape = ExtensionShape.Linear;
      factory.type = BodyExtensionType.Distance;
      factory.limit = ExtensionLimit.Minimal;
      factory.modify = true;
      ${commandEnd}
    }`, ["ExtendSheetFactory", "ExtensionShape", "BodyExtensionType", "ExtensionLimit"], [{
      id,
      edgeIds: uniqueIds,
      distance: millimetersToMeters(distanceMm)
    }]);
    return await this.state();
  }
  async validateBodies(ids, revision) {
    const before = await this.state();
    if (before.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${before.revision}`);
    }
    if (ids.length === 0) throw new Error("At least one body ID is required");
    const uniqueIds = [...new Set(ids)];
    if (uniqueIds.length !== ids.length) throw new Error("Body IDs must be unique");
    const bodies = uniqueIds.map((id) => before.bodies.find((body) => body.id === id));
    const missing = uniqueIds.filter((_id, index) => !bodies[index]);
    if (missing.length > 0) throw new Error(`Unknown body IDs: ${missing.join(", ")}`);
    const nativeChecks = await this.runtime.readNative(nativeFunction`function (args) {
      const wanted = new Set(args.ids);
      const result = [];
      for (const [versionId, item] of nativeApi.geo.geometryModel) {
        const id = nativeApi.db.lookupStableId(versionId);
        if (!wanted.has(id)) continue;
        const model = item.model;
        if (!model || typeof model.Check !== 'function') throw new Error('Native Check is unavailable for body ID: ' + id);
        result.push({ id, nativeCheckCodes: Array.from(model.Check(), Number) });
      }
      return result;
    }`, [], [{ ids: uniqueIds }]);
    const after = await this.state();
    if (after.documentToken !== before.documentToken || after.revision !== before.revision) {
      throw new Error("Plasticity document changed while bodies were being validated");
    }
    const checksById = new Map(nativeChecks.map((entry) => [entry.id, entry.nativeCheckCodes]));
    const unread = uniqueIds.filter((id) => !checksById.has(id));
    if (unread.length > 0) throw new Error(`Native validation did not return body IDs: ${unread.join(", ")}`);
    return {
      documentToken: after.documentToken,
      revision: after.revision,
      measurementSource: "native-brep",
      bodies: bodies.map((body) => {
        const current = body;
        const nativeCheckCodes = checksById.get(current.id);
        const nativeValid = nativeCheckCodes.length === 0;
        const boundaryEdgeIds = current.type === "Solid" ? [] : current.edges.filter((edge) => edge.faceIds.length === 1).map((edge) => edge.id);
        const closed = current.type === "Solid" ? nativeValid : current.type !== "Wire" && boundaryEdgeIds.length === 0;
        return {
          id: current.id,
          versionId: current.versionId,
          type: current.type,
          name: current.name,
          measurementSource: "native-brep",
          faceCount: current.faces.length,
          edgeCount: current.edges.length,
          boundaryEdgeIds,
          closed,
          nativeCheckCodes,
          nativeValid,
          printableSolid: current.type === "Solid" && closed && nativeValid
        };
      })
    };
  }
  async createPipes(spineIds, diameterMm, wallThicknessMm, revision) {
    const state = await this.state();
    if (state.revision !== revision) {
      throw new Error(`Stale reference: expected revision ${revision}, current revision is ${state.revision}`);
    }
    if (spineIds.length === 0) throw new Error("At least one Wire spine ID is required");
    const uniqueIds = [...new Set(spineIds)];
    if (uniqueIds.length !== spineIds.length) throw new Error("Wire spine IDs must be unique");
    if (!Number.isFinite(diameterMm) || diameterMm <= 0) throw new Error("Pipe diameter must be positive");
    if (!Number.isFinite(wallThicknessMm) || wallThicknessMm < 0) throw new Error("Pipe wall thickness must be nonnegative");
    const invalid = uniqueIds.filter((id) => state.bodies.find((body) => body.id === id)?.type !== "Wire");
    if (invalid.length > 0) throw new Error(`Pipe requires current Wire spines: ${invalid.join(", ")}`);
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${findView}
      ${commandStart("PipeCommand")}
      const spines = args.spineIds.map(id => {
        const spine = find(id);
        if (spine.constructor.name !== 'Wire') throw new Error('Pipe inputs must be Wire bodies');
        return spine;
      });
      factory.spines = spines;
      factory.diameter = args.diameter;
      factory.thickness = args.thickness;
      ${commandEnd}
    }`, ["PipeFactory"], [{
      spineIds: uniqueIds,
      diameter: millimetersToMeters(diameterMm),
      thickness: millimetersToMeters(wallThicknessMm)
    }]);
    return await this.state();
  }
  async revolveProfile(id, axisOriginMm, axis, angleDegrees, revision) {
    await this.assertRevision(revision);
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${findView}
      ${commandStart("RevolveCommand")}
      const view = find(args.id);
      if (view.constructor.name !== 'Wire') throw new Error('Profile must be a Wire');
      factory.curves = [view];
      factory.origin.fromArray(args.axisOrigin);
      factory.axis.fromArray(args.axis).normalize();
      factory.degrees = args.angleDegrees;
      ${commandEnd}
    }`, ["RevolveFactory"], [{
      id,
      axisOrigin: toMeters(axisOriginMm),
      axis,
      angleDegrees
    }]);
    return await this.state();
  }
  async thickenSheets(ids, frontMm, backMm, revision) {
    await this.assertRevision(revision);
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${findView}
      ${commandStart("ThickenSheetCommand")}
      const sheets = args.ids.map(find);
      for (const view of sheets) {
        if (view.constructor.name !== 'Sheet') throw new Error('Thicken inputs must be Sheets');
      }
      factory.sheets = sheets;
      factory.front = args.front;
      factory.back = args.back;
      ${commandEnd}
    }`, ["ThickenSheetFactory"], [{
      ids,
      front: millimetersToMeters(frontMm),
      back: millimetersToMeters(backMm)
    }]);
    return await this.state();
  }
  async draftFaces(id, faceIds, referenceFace, angleDegrees, revision) {
    await this.assertRevision(revision);
    if (referenceFace.bodyId === id && faceIds.includes(referenceFace.faceId)) {
      throw new Error("Draft faces must not include the neutral reference face");
    }
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${findView}
      ${commandStart("DraftFaceCommand")}
      const view = find(args.id);
      const faces = view.high.faces;
      factory.faces = args.faceIds.map(id => {
        const index = faces.versionIds.indexOf(id);
        if (index < 0) throw new Error('Stale or unknown draft face: ' + id);
        return faces.get(index);
      });
      const referenceView = find(args.referenceFace.bodyId);
      const referenceFaces = referenceView.high.faces;
      const referenceIndex = referenceFaces.versionIds.indexOf(args.referenceFace.faceId);
      if (referenceIndex < 0) throw new Error('Stale or unknown neutral reference face: ' + args.referenceFace.faceId);
      factory.reference = referenceFaces.get(referenceIndex);
      factory.degrees = args.angleDegrees;
      ${commandEnd}
    }`, ["DraftFaceFactory"], [{ id, faceIds, referenceFace, angleDegrees }]);
    return await this.state();
  }
  async offsetFaces(id, faceIds, distanceMm, revision) {
    await this.assertRevision(revision);
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${findView}
      ${commandStart("OffsetFaceCommand")}
      const view = find(args.id);
      const faces = view.high.faces;
      factory.faces = args.faceIds.map(id => {
        const index = faces.versionIds.indexOf(id);
        if (index < 0) throw new Error('Stale or unknown face: ' + id);
        return faces.get(index);
      });
      factory.distance = args.distance;
      ${commandEnd}
    }`, ["OffsetFaceFactory"], [{ id, faceIds, distance: millimetersToMeters(distanceMm) }]);
    return await this.state();
  }
  async moveFaces(references, deltaMm, revision) {
    const state = await this.assertRevision(revision);
    requireTopologySelection(state, references, "face");
    if (deltaMm.some((value) => !Number.isFinite(value)) || Math.hypot(...deltaMm) === 0) {
      throw new Error("Face move delta must be a finite nonzero vector");
    }
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${findFaceViews}
      ${commandStart("MoveFaceCommand")}
      factory.faces = selectedFaces;
      factory.move.fromArray(args.delta);
      ${commandEnd}
    }`, ["MultiMoveFaceFactory"], [{ faces: references, delta: toMeters(deltaMm) }]);
    return await this.state();
  }
  async rotateFaces(references, pivotMm, axis, degrees, revision) {
    const state = await this.assertRevision(revision);
    requireTopologySelection(state, references, "face");
    if (pivotMm.some((value) => !Number.isFinite(value))) throw new Error("Face rotation pivot must be finite");
    if (!Number.isFinite(degrees) || degrees === 0) throw new Error("Face rotation angle must be finite and nonzero");
    const unitAxis = normalize(axis, "Face rotation axis");
    await this.runtime.mutate(nativeFunction`async function (Factory, Vector, Quaternion, args) {
      ${findFaceViews}
      ${commandStart("RotateFaceCommand")}
      factory.faces = selectedFaces;
      factory.pivot.fromArray(args.pivot);
      factory.rotation.copy(new Quaternion().setFromAxisAngle(new Vector(...args.axis), args.radians));
      ${commandEnd}
    }`, ["MultiRotateFaceFactory", "Vector3", "Quaternion"], [{
      faces: references,
      pivot: toMeters(pivotMm),
      axis: unitAxis,
      radians: degreesToRadians(degrees)
    }]);
    return await this.state();
  }
  async scaleFaces(references, pivotMm, factors, revision) {
    const state = await this.assertRevision(revision);
    requireTopologySelection(state, references, "face");
    if (pivotMm.some((value) => !Number.isFinite(value))) throw new Error("Face scale pivot must be finite");
    if (factors.some((value) => !Number.isFinite(value) || value <= 0)) {
      throw new Error("Face scale factors must be finite and positive");
    }
    if (factors.every((value) => value === 1)) throw new Error("Face scale must change at least one factor");
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${findFaceViews}
      ${commandStart("ScaleFaceCommand")}
      factory.faces = selectedFaces;
      factory.pivot.fromArray(args.pivot);
      factory.scale.fromArray(args.factors);
      ${commandEnd}
    }`, ["MultiPlanarizingBasicScaleFaceFactory"], [{ faces: references, pivot: toMeters(pivotMm), factors }]);
    return await this.state();
  }
  async thickenFaces(references, frontMm, backMm, revision) {
    const state = await this.assertRevision(revision);
    requireTopologySelection(state, references, "face");
    requireSingleTopologyBody(references, "Thickened faces");
    const body = state.bodies.find((candidate) => candidate.id === references[0].bodyId);
    if (body.type !== "Solid" && body.type !== "Sheet") throw new Error("Native face thickening requires a Solid or Sheet body");
    if (!Number.isFinite(frontMm) || frontMm < 0 || !Number.isFinite(backMm) || backMm < 0) {
      throw new Error("Face-thickening front and back distances must be finite and nonnegative");
    }
    if (frontMm === 0 && backMm === 0) throw new Error("Face thickening requires a positive front or back distance");
    await this.runtime.mutate(nativeFunction`async function (Factory, Command, args) {
      ${findFaceViews}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.faces = selectedFaces;
          factory.front = args.front;
          factory.back = args.back;
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["ThickenFaceFactory", "ThickenFaceCommand"], [{
      faces: references,
      front: millimetersToMeters(frontMm),
      back: millimetersToMeters(backMm)
    }]);
    return await this.state();
  }
  async offsetFaceLoops(references, distanceMm, individual, revision) {
    const state = await this.assertRevision(revision);
    requireTopologySelection(state, references, "face");
    requireSingleTopologyBody(references, "Offset face loops");
    const body = state.bodies.find((candidate) => candidate.id === references[0].bodyId);
    if (body.type !== "Solid" && body.type !== "Sheet") throw new Error("Native face-loop offset requires a Solid or Sheet body");
    if (!Number.isFinite(distanceMm) || distanceMm === 0) throw new Error("Face-loop offset distance must be finite and nonzero");
    await this.runtime.mutate(nativeFunction`async function (Factory, Command, args) {
      ${findFaceViews}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.faces = selectedFaces;
          factory.distance = args.distance;
          factory.isIndividual = args.individual;
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["OffsetFaceLoopFactory", "OffsetFaceLoopCommand"], [{
      faces: references,
      distance: millimetersToMeters(distanceMm),
      individual
    }]);
    return await this.state();
  }
  async patchSolidEdgeLoops(references, revision) {
    const state = await this.assertRevision(revision);
    requireTopologySelection(state, references, "edge");
    requireSingleTopologyBody(references, "Patched Solid edge loops");
    const body = state.bodies.find((candidate) => candidate.id === references[0].bodyId);
    if (body.type !== "Solid") throw new Error("Native Solid edge-loop patching requires a Solid body");
    await this.runtime.mutate(nativeFunction`async function (Factory, Command, args) {
      ${findEdgeViews}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.edges = selectedEdges;
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["PatchHoleInSolidFactory", "PatchHoleInSolidCommand"], [{ edges: references }]);
    return await this.state();
  }
  async moveEdges(references, deltaMm, revision) {
    const state = await this.assertRevision(revision);
    requireTopologySelection(state, references, "edge");
    requireSingleTopologyBody(references, "Moved edges");
    if (deltaMm.some((value) => !Number.isFinite(value)) || Math.hypot(...deltaMm) === 0) {
      throw new Error("Edge move delta must be a finite nonzero vector");
    }
    await this.runtime.mutate(nativeFunction`async function (Factory, Command, args) {
      ${findEdgeViews}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.shell = view;
          factory.edges = selectedEdges;
          factory.move.fromArray(args.delta);
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["MoveEdgeFactory", "MoveEdgeCommand"], [{ edges: references, delta: toMeters(deltaMm) }]);
    return await this.state();
  }
  async offsetEdges(references, distanceMm, revision) {
    const state = await this.assertRevision(revision);
    requireTopologySelection(state, references, "edge");
    requireSingleTopologyBody(references, "Offset edges");
    if (!Number.isFinite(distanceMm) || distanceMm === 0) throw new Error("Edge offset distance must be finite and nonzero");
    await this.runtime.mutate(nativeFunction`async function (Factory, Command, args) {
      ${findEdgeViews}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.shell = view;
          factory.edges = selectedEdges;
          factory.distance = args.distance;
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["OffsetEdgeFactory", "OffsetEdgeCommand"], [{ edges: references, distance: millimetersToMeters(distanceMm) }]);
    return await this.state();
  }
  async deleteEdges(references, revision) {
    const state = await this.assertRevision(revision);
    requireTopologySelection(state, references, "edge");
    requireSingleTopologyBody(references, "Deleted edges");
    await this.runtime.mutate(nativeFunction`async function (Factory, Command, args) {
      ${findEdgeViews}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.shell = view;
          factory.edges = selectedEdges;
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["DeleteEdgeFactory", "DeleteEdgeCommand"], [{ edges: references }]);
    return await this.state();
  }
  async offsetVertices(references, distanceMm, revision) {
    const state = await this.assertRevision(revision);
    if (references.length === 0) throw new Error("At least one shell vertex reference is required");
    const keys = references.map(({ bodyId, vertexId }) => `${bodyId}:${vertexId}`);
    if (new Set(keys).size !== keys.length) throw new Error("Shell vertex references must be unique");
    if (new Set(references.map(({ bodyId }) => bodyId)).size !== 1) {
      throw new Error("Offset shell vertices must belong to one body");
    }
    for (const [index, reference] of references.entries()) requireVertexReference(state, reference, `vertices[${index}]`);
    const body = state.bodies.find((candidate) => candidate.id === references[0].bodyId);
    if (body.type !== "Solid" && body.type !== "Sheet") {
      throw new Error("Native shell-vertex offset requires a Solid or Sheet body");
    }
    if (!Number.isFinite(distanceMm) || distanceMm <= 0) {
      throw new Error("Shell-vertex offset distance must be finite and positive");
    }
    await this.runtime.mutate(nativeFunction`async function (Factory, Command, pk_default, args) {
      const wanted = new Set(args.vertices.map(reference => reference.bodyId + ':' + reference.vertexId));
      const selectedByKey = new Map();
      for (const entry of nativeApi.pointSnapEntries()) {
        for (let index = 0; index < (entry.positions?.length ?? 0) / 3; index += 1) {
          const snap = entry.lookup(index);
          if (!['Snaps_ShellVertexSnap', 'ShellVertexSnap'].includes(snap?.constructor?.name)) continue;
          const bodyId = nativeApi.db.lookupStableId(snap.item?.versionId);
          const vertexId = snap.model?.Id?.();
          const key = bodyId + ':' + vertexId;
          if (wanted.has(key)) selectedByKey.set(key, snap);
        }
      }
      const missing = Array.from(wanted).filter(key => !selectedByKey.has(key));
      if (missing.length > 0) throw new Error('Stale or unavailable shell vertices: ' + missing.join(', '));
      const selectedSnaps = args.vertices.map(reference => selectedByKey.get(reference.bodyId + ':' + reference.vertexId));
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          nativeApi.configureOffsetVertices(factory, selectedSnaps, pk_default.a);
          factory.distance = args.distance;
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["OffsetVertexFactory", "OffsetVertexCommand", "pk_default"], [{ vertices: references, distance: millimetersToMeters(distanceMm) }]);
    return await this.state();
  }
  async rectangularFacePattern(references, direction1, count1, spacing1Mm, direction2, count2, spacing2Mm, revision) {
    const state = await this.assertRevision(revision);
    requireTopologySelection(state, references, "face");
    requireSingleTopologyBody(references, "Patterned faces");
    const body = state.bodies.find((candidate) => candidate.id === references[0].bodyId);
    if (body.type !== "Solid" && body.type !== "Sheet") throw new Error("Native face patterns require a Solid or Sheet body");
    const unitDirection1 = normalize(direction1, "Rectangular face pattern direction1");
    const unitDirection2 = normalize(direction2, "Rectangular face pattern direction2");
    if (!Number.isInteger(count1) || count1 < 2 || count1 > 1e3) throw new Error("Rectangular face pattern count1 must be an integer between 2 and 1000");
    if (!Number.isInteger(count2) || count2 < 1 || count2 > 1e3) throw new Error("Rectangular face pattern count2 must be an integer between 1 and 1000");
    if (!Number.isFinite(spacing1Mm) || spacing1Mm <= 0) throw new Error("Rectangular face pattern spacing1 must be positive");
    if (!Number.isFinite(spacing2Mm) || spacing2Mm < 0 || count2 > 1 && spacing2Mm === 0) throw new Error("Rectangular face pattern spacing2 must be positive when count2 is greater than one");
    if (count2 > 1 && nearlyParallel(unitDirection1, unitDirection2)) throw new Error("Rectangular face pattern directions must not be parallel");
    await this.runtime.mutate(nativeFunction`async function (Factory, Command, Vector, args) {
      ${findFaceViews}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      const view = find(args.faces[0].bodyId);
      let failure;
      const command = new Command(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.shell = view;
          factory.faces = selectedFaces;
          factory.dir1 = new Vector(...args.direction1);
          factory.dir2 = new Vector(...args.direction2);
          factory.mode = 'spacing';
          factory.num1 = args.count1;
          factory.num2 = args.count2;
          factory.distance1 = args.spacing1;
          factory.distance2 = args.spacing2;
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["RectangularArrayFacesFactory", "RectangularArrayFacesCommand", "Vector3"], [{
      faces: references,
      direction1: unitDirection1,
      count1,
      spacing1: millimetersToMeters(spacing1Mm),
      direction2: unitDirection2,
      count2,
      spacing2: millimetersToMeters(spacing2Mm)
    }]);
    return await this.state();
  }
  async radialFacePattern(references, centerMm, axis, count, sweepDegrees, revision) {
    const state = await this.assertRevision(revision);
    requireTopologySelection(state, references, "face");
    requireSingleTopologyBody(references, "Patterned faces");
    const body = state.bodies.find((candidate) => candidate.id === references[0].bodyId);
    if (body.type !== "Solid" && body.type !== "Sheet") throw new Error("Native face patterns require a Solid or Sheet body");
    if (centerMm.some((value) => !Number.isFinite(value))) throw new Error("Radial face pattern center must be finite");
    const unitAxis = normalize(axis, "Radial face pattern axis");
    if (!Number.isInteger(count) || count < 2 || count > 1e3) throw new Error("Radial face pattern count must be an integer between 2 and 1000");
    if (!Number.isFinite(sweepDegrees) || sweepDegrees <= 0 || sweepDegrees > 360) throw new Error("Radial face pattern sweep must be greater than zero and at most 360 degrees");
    await this.runtime.mutate(nativeFunction`async function (Factory, Command, Vector, args) {
      ${findFaceViews}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      const view = find(args.faces[0].bodyId);
      const axis = new Vector(...args.axis);
      const reference = Math.abs(axis.z) < 0.9 ? new Vector(0, 0, 1) : new Vector(0, 1, 0);
      let failure;
      const command = new Command(editor);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.shell = view;
          factory.faces = selectedFaces;
          factory.center = new Vector(...args.center);
          factory.dir1 = reference.cross(axis).normalize();
          factory.dir2 = axis;
          factory.mode = 'total';
          factory.num1 = 1;
          factory.num2 = args.count;
          factory.angle = args.radians;
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await editor.exec(command);
      if (failure) throw failure;
    }`, ["RadialArrayFacesFactory", "RadialArrayFacesCommand", "Vector3"], [{
      faces: references,
      center: toMeters(centerMm),
      axis: unitAxis,
      count,
      radians: degreesToRadians(sweepDegrees)
    }]);
    return await this.state();
  }
  async hollowFaces(id, faceIds, wallThicknessMm, direction, revision) {
    await this.assertRevision(revision);
    const signedThickness = direction === "inward" ? -wallThicknessMm : wallThicknessMm;
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${findView}
      ${commandStart("HollowFacesCommand")}
      const view = find(args.id);
      const faces = view.high.faces;
      factory.faces = args.faceIds.map(id => {
        const index = faces.versionIds.indexOf(id);
        if (index < 0) throw new Error('Stale or unknown face: ' + id);
        return faces.get(index);
      });
      factory.thickness = args.thickness;
      ${commandEnd}
    }`, ["HollowFacesFactory"], [{ id, faceIds, thickness: millimetersToMeters(signedThickness) }]);
    return await this.state();
  }
  async hollowSolids(ids, wallThicknessMm, direction, revision) {
    const state = await this.assertRevision(revision);
    if (ids.length === 0) throw new Error("At least one Solid is required for closed hollowing");
    if (new Set(ids).size !== ids.length) throw new Error("Closed-hollow Solid IDs must be unique");
    if (!Number.isFinite(wallThicknessMm) || wallThicknessMm <= 0) {
      throw new Error("Closed-hollow wall thickness must be positive");
    }
    if (direction !== "inward" && direction !== "outward") {
      throw new Error(`Unsupported closed-hollow direction: ${String(direction)}`);
    }
    const currentSolids = new Set(state.bodies.filter((body) => body.type === "Solid").map((body) => body.id));
    const invalid = ids.filter((id) => !currentSolids.has(id));
    if (invalid.length > 0) throw new Error(`Closed hollowing requires current Solids: ${invalid.join(", ")}`);
    const signedThickness = direction === "inward" ? -wallThicknessMm : wallThicknessMm;
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${findView}
      ${commandStart("HollowSolidsCommand")}
      const solids = args.ids.map(find);
      for (const view of solids) {
        if (view.constructor.name !== 'Solid') throw new Error('Closed hollowing inputs must be Solids');
      }
      factory.solids = solids;
      factory.thickness = args.thickness;
      factory.local = false;
      ${commandEnd}
    }`, ["HollowSolidsFactory"], [{ ids, thickness: millimetersToMeters(signedThickness) }]);
    return await this.state();
  }
  async mirror(ids, planeOriginMm, planeNormal, keepOriginal, revision) {
    await this.assertRevision(revision);
    if (new Set(ids).size !== ids.length) throw new Error("Mirror body IDs must be unique");
    await this.runtime.mutate(nativeFunction`async function (Factory, args) {
      ${findView}
      ${commandStart("MirrorCommand")}
      const originals = args.ids.map(find);
      const beforeIds = new Set(Array.from(nativeApi.geo.geometryModel.keys(), versionId => nativeApi.db.lookupStableId(versionId)));
      factory.shells = originals;
      factory.origin.fromArray(args.origin);
      factory.normal.fromArray(args.normal);
      // Native move is a mirror-offset distance, not a copy/replace flag.
      factory.move = 0;
      factory.shouldCut = false;
      factory.shouldUnion = false;
      const result = await factory.commit();
      if (!args.keepOriginal) {
        const reflected = Array.from(nativeApi.geo.geometryModel).filter(([versionId, item]) => {
          const id = nativeApi.db.lookupStableId(versionId);
          return Number.isInteger(id) && !beforeIds.has(id)
            && originals.some(original => original.constructor.name === item.view?.constructor?.name);
        });
        if (reflected.length !== originals.length) throw new Error('Mirror did not create one reflected body per source; originals were not deleted');
        const transaction = nativeApi.db.makeTransaction();
        for (const original of originals) transaction.delete(original);
        await nativeApi.db.commit(transaction);
      }
      return result;
    } catch (error) { failure = error; throw error; }
    };
    await this.exec(command);
    if (failure) throw failure;
    }`, ["MirrorFactory"], [{ ids, origin: toMeters(planeOriginMm), normal: planeNormal, keepOriginal }]);
    return await this.state();
  }
  async rectangularPattern(ids, direction1, count1, spacing1Mm, direction2, count2, spacing2Mm, revision) {
    await this.assertRevision(revision);
    if (count2 > 1 && nearlyParallel(direction1, direction2)) throw new Error("Rectangular pattern directions must not be parallel");
    await this.runtime.mutate(nativeFunction`async function (Factory, Vector, args) {
      ${findView}
      ${commandStart("RectangularArrayCommand")}
      factory.items = args.ids.map(find);
      factory.dir1 = new Vector(...args.direction1).normalize();
      factory.dir2 = new Vector(...args.direction2).normalize();
      factory.mode = 'spacing';
      factory.num1 = args.count1;
      factory.num2 = args.count2;
      factory.distance1 = args.spacing1;
      factory.distance2 = args.spacing2;
      ${commandEnd}
    }`, ["RectangularArrayFactory", "Vector3"], [{
      ids,
      direction1,
      count1,
      spacing1: millimetersToMeters(spacing1Mm),
      direction2,
      count2,
      spacing2: millimetersToMeters(spacing2Mm)
    }]);
    return await this.state();
  }
  async radialPattern(ids, centerMm, axis, count, sweepDegrees, revision) {
    await this.assertRevision(revision);
    await this.runtime.mutate(nativeFunction`async function (Factory, Vector, args) {
      ${findView}
      ${commandStart("RadialArrayCommand")}
      const axis = new Vector(...args.axis).normalize();
      const reference = Math.abs(axis.z) < 0.9 ? new Vector(0, 0, 1) : new Vector(0, 1, 0);
      factory.items = args.ids.map(find);
      factory.center = new Vector(...args.center);
      factory.dir1 = reference.cross(axis).normalize();
      factory.dir2 = axis;
      factory.mode = 'total';
      factory.num1 = 1;
      factory.num2 = args.count;
      factory.angle = args.radians;
      ${commandEnd}
    }`, ["RadialArrayFactory", "Vector3"], [{
      ids,
      center: toMeters(centerMm),
      axis,
      count,
      radians: degreesToRadians(sweepDegrees)
    }]);
    return await this.state();
  }
  async rename(id, name, revision) {
    await this.assertRevision(revision);
    await this.runtime.mutate(nativeFunction`async function (args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      const view = find(args.id);
      this.selection.selected.removeAll();
      let failure;
      const command = new this.commands.GroupSelectedCommand(this);
      command.remember = false;
      command.execute = async function () {
        try { nativeApi.db.nodes.setName(nativeApi.db.nodes.item2key(view), args.name); }
        catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, [], [{ id, name }]);
    return await this.state();
  }
  async remove(ids, revision) {
    await this.assertRevision(revision);
    await this.runtime.mutate(nativeFunction`async function (args) {
      ${findView}
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      this.selection.selected.removeAll();
      for (const view of args.ids.map(find)) this.selection.selected.add(view);
      const command = new this.commands.DeleteCommand(this);
      command.remember = false;
      let failure;
      const execute = command.execute.bind(command);
      command.execute = async function () {
        try { return await execute(); }
        catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, [], [{ ids }]);
    return await this.state();
  }
  async undo(revision) {
    if (revision) await this.assertRevision(revision);
    await this.runtime.mutate(`async function () { if (this.executor.isBusy) throw new Error('Plasticity is busy'); await this.undo(); }`, []);
    return await this.state();
  }
  async redo(revision) {
    if (revision) await this.assertRevision(revision);
    await this.runtime.mutate(`async function () { if (this.executor.isBusy) throw new Error('Plasticity is busy'); await this.redo(); }`, []);
    return await this.state();
  }
  async exportStep(ids, outputPath, revision) {
    if (revision) await this.assertRevision(revision);
    const output = (0, import_node_path.resolve)(outputPath);
    if (![".step", ".stp"].includes((0, import_node_path.extname)(output).toLowerCase())) throw new Error("STEP output must end in .step or .stp");
    await assertAbsent(output);
    await (0, import_promises.mkdir)((0, import_node_path.dirname)(output), { recursive: true });
    const staging = await (0, import_promises.mkdtemp)((0, import_node_path.join)((0, import_node_path.dirname)(output), ".plasticity-step-"));
    const temporary = (0, import_node_path.join)(staging, "geometry.step");
    try {
      await this.runtime.mutate(nativeFunction`async function (Factory, args) {
        ${findView}
        if (this.executor.isBusy) throw new Error('Plasticity is busy');
        const factory = new Factory(this);
        factory.items = args.ids.map(find);
        factory.filePath = args.path;
        await factory.commit();
      }`, ["ExportCadFactory"], [{ ids, path: temporary }]);
      const text = await (0, import_promises.readFile)(temporary, "utf8");
      if (!text.startsWith("ISO-10303-21;") || !text.includes("END-ISO-10303-21;")) throw new Error("Plasticity produced an invalid STEP file");
      await (0, import_promises.copyFile)(temporary, output, import_node_fs.constants.COPYFILE_EXCL);
      return { path: output, bytes: (await (0, import_promises.stat)(output)).size };
    } finally {
      if (!this.runtime.isUncertain()) {
        await (0, import_promises.rm)(temporary, { force: true }).catch(() => void 0);
        await (0, import_promises.rmdir)(staging).catch(() => void 0);
      }
    }
  }
  async exportParasolid(ids, outputPath, revision) {
    const state = await this.assertRevision(revision);
    requireCadExportBodies(state, ids, "Parasolid");
    const output = (0, import_node_path.resolve)(outputPath);
    const extension = (0, import_node_path.extname)(output).toLowerCase();
    if (extension !== ".x_t" && extension !== ".x_b") throw new Error("Parasolid output must end in .x_t or .x_b");
    await assertAbsent(output);
    await (0, import_promises.mkdir)((0, import_node_path.dirname)(output), { recursive: true });
    const staging = await (0, import_promises.mkdtemp)((0, import_node_path.join)((0, import_node_path.dirname)(output), ".plasticity-parasolid-"));
    const temporary = (0, import_node_path.join)(staging, `geometry${extension}`);
    try {
      await this.runtime.mutate(nativeFunction`async function (Factory, args) {
        ${findView}
        if (this.executor.isBusy) throw new Error('Plasticity is busy');
        const factory = new Factory(this);
        factory.items = args.ids.map(find);
        factory.filePath = args.path;
        await factory.commit();
      }`, ["ExportCadFactory"], [{ ids, path: temporary }]);
      const bytes = await validateParasolidPath(temporary, "Plasticity Parasolid output");
      await (0, import_promises.copyFile)(temporary, output, import_node_fs.constants.COPYFILE_EXCL);
      return {
        path: output,
        bytes,
        format: extension === ".x_t" ? "parasolid-text" : "parasolid-binary"
      };
    } finally {
      if (!this.runtime.isUncertain()) {
        await (0, import_promises.rm)(temporary, { force: true }).catch(() => void 0);
        await (0, import_promises.rmdir)(staging).catch(() => void 0);
      }
    }
  }
  async exportStl(ids, outputPath, revision, chordToleranceMm, angleToleranceDegrees) {
    await this.assertRevision(revision);
    const output = (0, import_node_path.resolve)(outputPath);
    if ((0, import_node_path.extname)(output).toLowerCase() !== ".stl") throw new Error("STL output must end in .stl");
    await assertAbsent(output);
    await (0, import_promises.mkdir)((0, import_node_path.dirname)(output), { recursive: true });
    const staging = await (0, import_promises.mkdtemp)((0, import_node_path.join)((0, import_node_path.dirname)(output), ".plasticity-stl-"));
    const temporary = (0, import_node_path.join)(staging, "geometry.stl");
    try {
      await this.runtime.mutate(nativeFunction`async function (Factory, args) {
        ${findView}
        if (this.executor.isBusy) throw new Error('Plasticity is busy');
        const factory = new Factory(this);
        factory.shells = args.ids.map(find);
        factory.filePath = args.path;
        factory.unit = 'millimeter';
        factory.curveChordTolerance = args.chordTolerance;
        factory.surfacePlaneTolerance = args.chordTolerance;
        factory.curveChordAngleDegrees = args.angleToleranceDegrees;
        factory.surfacePlaneAngleDegrees = args.angleToleranceDegrees;
        await factory.commit();
      }`, ["STLExportFactory"], [{
        ids,
        path: temporary,
        chordTolerance: millimetersToMeters(chordToleranceMm),
        angleToleranceDegrees
      }]);
      const temporarySize = (await (0, import_promises.stat)(temporary)).size;
      if (temporarySize === 0 || temporarySize > MAX_THREE_MF_ARCHIVE_BYTES) throw new Error("Plasticity produced an empty or excessively large 3MF archive");
      const data = await (0, import_promises.readFile)(temporary);
      const triangles = validateBinaryStl(data);
      await (0, import_promises.copyFile)(temporary, output, import_node_fs.constants.COPYFILE_EXCL);
      return { path: output, bytes: data.length, triangles, chordToleranceMm, angleToleranceDegrees };
    } finally {
      if (!this.runtime.isUncertain()) {
        await (0, import_promises.rm)(temporary, { force: true }).catch(() => void 0);
        await (0, import_promises.rmdir)(staging).catch(() => void 0);
      }
    }
  }
  async export3mf(ids, outputPath, revision, chordToleranceMm, angleToleranceDegrees) {
    const state = await this.assertRevision(revision);
    requireMeshExportBodies(state, ids);
    if (!Number.isFinite(chordToleranceMm) || chordToleranceMm <= 0) throw new Error("3MF chord tolerance must be a positive finite millimeter value");
    if (!Number.isFinite(angleToleranceDegrees) || angleToleranceDegrees <= 0 || angleToleranceDegrees > 90) throw new Error("3MF angle tolerance must be within (0, 90] degrees");
    const output = (0, import_node_path.resolve)(outputPath);
    if ((0, import_node_path.extname)(output).toLowerCase() !== ".3mf") throw new Error("3MF output must end in .3mf");
    await assertAbsent(output);
    await (0, import_promises.mkdir)((0, import_node_path.dirname)(output), { recursive: true });
    const staging = await (0, import_promises.mkdtemp)((0, import_node_path.join)((0, import_node_path.dirname)(output), ".plasticity-3mf-"));
    const temporary = (0, import_node_path.join)(staging, "geometry.3mf");
    try {
      await this.runtime.mutate(nativeFunction`async function (Factory, args) {
        ${findView}
        if (this.executor.isBusy) throw new Error('Plasticity is busy');
        const factory = new Factory(this);
        factory.shells = args.ids.map(find);
        factory.filePath = args.path;
        factory.scale = args.scale;
        factory.curveChordTolerance = args.chordTolerance;
        factory.surfacePlaneTolerance = args.chordTolerance;
        factory.curveChordAngleDegrees = args.angleToleranceDegrees;
        factory.surfacePlaneAngleDegrees = args.angleToleranceDegrees;
        await factory.commit();
      }`, ["ThreeMfExportFactory"], [{
        ids,
        path: temporary,
        scale: 1e-3,
        chordTolerance: millimetersToMeters(chordToleranceMm),
        angleToleranceDegrees
      }]);
      const data = await (0, import_promises.readFile)(temporary);
      const validation = validateThreeMfArchive(data);
      await (0, import_promises.copyFile)(temporary, output, import_node_fs.constants.COPYFILE_EXCL);
      return {
        path: output,
        bytes: data.length,
        sourceUnits: "millimeter",
        ...validation,
        chordToleranceMm,
        angleToleranceDegrees
      };
    } finally {
      if (!this.runtime.isUncertain()) {
        await (0, import_promises.rm)(temporary, { force: true }).catch(() => void 0);
        await (0, import_promises.rmdir)(staging).catch(() => void 0);
      }
    }
  }
  async exportObj(ids, outputPath, revision, chordToleranceMm, angleToleranceDegrees) {
    const state = await this.assertRevision(revision);
    requireMeshExportBodies(state, ids, "OBJ");
    if (!Number.isFinite(chordToleranceMm) || chordToleranceMm <= 0) throw new Error("OBJ chord tolerance must be a positive finite millimeter value");
    if (!Number.isFinite(angleToleranceDegrees) || angleToleranceDegrees <= 0 || angleToleranceDegrees > 90) throw new Error("OBJ angle tolerance must be within (0, 90] degrees");
    const output = (0, import_node_path.resolve)(outputPath);
    if ((0, import_node_path.extname)(output).toLowerCase() !== ".obj") throw new Error("OBJ output must end in .obj");
    await assertAbsent(output);
    await (0, import_promises.mkdir)((0, import_node_path.dirname)(output), { recursive: true });
    const staging = await (0, import_promises.mkdtemp)((0, import_node_path.join)((0, import_node_path.dirname)(output), ".plasticity-obj-"));
    const temporary = (0, import_node_path.join)(staging, "geometry.obj");
    try {
      await this.runtime.mutate(nativeFunction`async function (Factory, args) {
        ${findView}
        if (this.executor.isBusy) throw new Error('Plasticity is busy');
        const factory = new Factory(this);
        factory.shells = args.ids.map(find);
        factory.filePath = args.path;
        factory.unit = 'millimeter';
        factory.scale = 1;
        factory.upAxis = 'z';
        factory.showWireframe = false;
        factory.simplify = false;
        factory.curveChordTolerance = args.chordTolerance;
        factory.surfacePlaneTolerance = args.chordTolerance;
        factory.curveChordAngleDegrees = args.angleToleranceDegrees;
        factory.surfacePlaneAngleDegrees = args.angleToleranceDegrees;
        await factory.commit();
      }`, ["OBJExportFactory"], [{
        ids,
        path: temporary,
        chordTolerance: millimetersToMeters(chordToleranceMm),
        angleToleranceDegrees
      }]);
      const temporarySize = (await (0, import_promises.stat)(temporary)).size;
      if (temporarySize === 0 || temporarySize > MAX_OBJ_BYTES) throw new Error("Plasticity produced an empty or excessively large OBJ file");
      const data = await (0, import_promises.readFile)(temporary);
      const validation = validateObj(data);
      await (0, import_promises.copyFile)(temporary, output, import_node_fs.constants.COPYFILE_EXCL);
      return {
        path: output,
        bytes: data.length,
        sourceUnits: "millimeter",
        upAxis: "z",
        ...validation,
        chordToleranceMm,
        angleToleranceDegrees
      };
    } finally {
      if (!this.runtime.isUncertain()) {
        await (0, import_promises.rm)(temporary, { force: true }).catch(() => void 0);
        await (0, import_promises.rmdir)(staging).catch(() => void 0);
      }
    }
  }
  async exportSvg(ids, outputPath, revision, curveChordToleranceMm = 0.05, curveChordAngleDegrees = 5) {
    const before = await this.assertRevision(revision);
    requireWireBodyIds(before, ids);
    if (!Number.isFinite(curveChordToleranceMm) || curveChordToleranceMm <= 0 || curveChordToleranceMm > 5) {
      throw new Error("SVG curve chord tolerance must be within (0, 5] mm");
    }
    if (!Number.isFinite(curveChordAngleDegrees) || curveChordAngleDegrees <= 0 || curveChordAngleDegrees > 30) {
      throw new Error("SVG curve angle tolerance must be within (0, 30] degrees");
    }
    const output = (0, import_node_path.resolve)(outputPath);
    if ((0, import_node_path.extname)(output).toLowerCase() !== ".svg") throw new Error("SVG output must end in .svg");
    await assertAbsent(output);
    const curves = await this.runtime.readNative(nativeFunction`function (args) {
      const tessellateCurve = (${tessellateCurve.toString()});
      const isExactSvgCubicPolynomialDegree = (${isExactSvgCubicPolynomialDegree.toString()});
      const mm = value => value * 1000;
      const vector = value => [mm(value.x), mm(value.y), mm(value.z)];
      const directionVector = value => [value.x, value.y, value.z];
      const direction = value => {
        const length = Math.hypot(value.x, value.y, value.z);
        if (!(length > 0)) throw new Error('Native circular curve has a zero plane normal');
        return [value.x / length, value.y / length, value.z / length];
      };
      const result = [];
      let totalApproximationPoints = 0;
      for (const wantedId of args.ids) {
        let found;
        for (const [versionId, item] of nativeApi.geo.geometryModel) {
          if (nativeApi.db.lookupStableId(versionId) === wantedId) { found = [versionId, item]; break; }
        }
        if (!found) throw new Error('Unknown current Wire ID: ' + wantedId);
        const [versionId, item] = found;
        if (item.view?.constructor?.name !== 'Wire') throw new Error('SVG export requires a Wire: ' + wantedId);
        const basis = item.model?.FindPlanarBasis?.();
        const edges = item.model?.GetEdges?.();
        if (!basis || !edges) throw new Error('SVG export requires a planar native Wire: ' + wantedId);
        let closed = true;
        for (const vertex of Array.from(item.view.vertices ?? [])) {
          if (nativeApi.db.lookupTopologyItem(vertex).IsSpur()) { closed = false; break; }
        }
        const segments = [];
        for (let index = 0; index < edges.Size(); index++) {
          const edge = edges.Get(index);
          const wrapped = edge.GetCurve();
          const curve = wrapped?.curve ?? wrapped;
          const curveType = String(curve?.constructor?.name ?? 'Unknown');
          const startEvaluation = edge.GetPointAndTangent(0);
          const endEvaluation = edge.GetPointAndTangent(1);
          let circle = null;
          let ellipse = null;
          let cubicBezierSpans = null;
          let rationalConic = null;
          let approximation = null;
          if (curveType === 'Circle') {
            const info = curve.GetInfo?.();
            const circleBasis = info?.basis;
            if (!circleBasis || !Number.isFinite(info?.radius) || !(info.radius > 0)) {
              throw new Error('Plasticity returned incomplete analytic data for a circular Wire segment');
            }
            circle = {
              centerMm: vector(circleBasis.Location),
              radiusMm: mm(info.radius),
              normal: direction(circleBasis.Axis),
              samplesMm: [0, 0.25, 0.5, 0.75, 1].map(parameter => vector(edge.GetPointAndTangent(parameter).position)),
            };
          } else if (curveType === 'Ellipse') {
            const carrierInterval = curve.GetInterval?.();
            const uMin = Number(wrapped?.uMin);
            const uMax = Number(wrapped?.uMax);
            const carrierMin = Number(carrierInterval?.tmin);
            const carrierMax = Number(carrierInterval?.tmax);
            if ([uMin, uMax, carrierMin, carrierMax].every(Number.isFinite) && uMax !== uMin && carrierMax > carrierMin) {
              const fromMin = curve.GetPoint(uMin);
              const fromMax = curve.GetPoint(uMax);
              const minMatchesStart = Math.hypot(fromMin.x - startEvaluation.position.x, fromMin.y - startEvaluation.position.y, fromMin.z - startEvaluation.position.z) <= 1e-9;
              const maxMatchesStart = Math.hypot(fromMax.x - startEvaluation.position.x, fromMax.y - startEvaluation.position.y, fromMax.z - startEvaluation.position.z) <= 1e-9;
              const minMatchesEnd = Math.hypot(fromMin.x - endEvaluation.position.x, fromMin.y - endEvaluation.position.y, fromMin.z - endEvaluation.position.z) <= 1e-9;
              const maxMatchesEnd = Math.hypot(fromMax.x - endEvaluation.position.x, fromMax.y - endEvaluation.position.y, fromMax.z - endEvaluation.position.z) <= 1e-9;
              let parameterStart = NaN;
              let parameterEnd = NaN;
              if (minMatchesStart && maxMatchesEnd) { parameterStart = uMin; parameterEnd = uMax; }
              else if (maxMatchesStart && minMatchesEnd) { parameterStart = uMax; parameterEnd = uMin; }
              if (Number.isFinite(parameterStart) && Number.isFinite(parameterEnd)) {
                ellipse = {
                  carrierSamplesMm: [0, 0.25, 0.5, 0.75, 1].map(fraction => vector(curve.GetPoint(carrierMin + (carrierMax - carrierMin) * fraction))),
                  parameterStart,
                  parameterEnd,
                  parameterPeriod: carrierMax - carrierMin,
                  startTangent: directionVector(startEvaluation.tangent),
                };
              }
            }
            if (!ellipse) {
              const tessellation = tessellateCurve(parameter => {
                const evaluated = edge.GetPointAndTangent(parameter);
                return { point: vector(evaluated.position), tangent: directionVector(evaluated.tangent) };
              }, args.curveChordToleranceMm, args.curveChordAngleDegrees);
              totalApproximationPoints += tessellation.points.length;
              if (totalApproximationPoints > 200_000) throw new Error('SVG export exceeds the total adaptive-curve point limit');
              approximation = { pointsMm: tessellation.points, maxChordDeviationMm: tessellation.maxChordDeviationMm };
            }
          } else if (curveType === 'BCurve') {
            try {
              const info = curve.GetInfo?.();
              if (info?.isRational === true) {
                const sample = parameter => vector(edge.GetPointAndTangent(parameter).position);
                rationalConic = {
                  fitSamplesMm: [0.1, 0.3, 0.5, 0.7, 0.9].map(sample),
                  validationSamplesMm: Array.from({ length: 65 }, (_, index) => sample(index / 64)),
                  startTangent: directionVector(startEvaluation.tangent),
                };
              }
              // Each non-rational B-spline knot span of degree 1-3 is polynomial
              // and can be represented exactly by an SVG cubic, including periodic
              // curves. The per-span native sample checks below remain the gate.
              if (isExactSvgCubicPolynomialDegree(info?.degree, info?.isRational) && Number.isInteger(info?.numDistinctKnots) && info.numDistinctKnots >= 2 && info.knotVals) {
              const knotParameters = [];
              for (let knotIndex = 0; knotIndex < info.numDistinctKnots; knotIndex++) {
                const parameter = Number(edge.Normalize(Number(info.knotVals[knotIndex])));
                if (Number.isFinite(parameter) && parameter >= -1e-10 && parameter <= 1 + 1e-10) knotParameters.push(Math.max(0, Math.min(1, parameter)));
              }
              knotParameters.push(0, 1);
              const breaks = Array.from(new Set(knotParameters.sort((left, right) => left - right).map(parameter => Number(parameter.toPrecision(14)))));
              if (breaks[0] === 0 && breaks.at(-1) === 1 && breaks.length >= 2 && breaks.length <= 1_025) {
                const sample = parameter => vector(edge.GetPointAndTangent(parameter).position);
                const spans = [];
                for (let spanIndex = 0; spanIndex < breaks.length - 1; spanIndex++) {
                  const start = breaks[spanIndex];
                  const end = breaks[spanIndex + 1];
                  if (!(end > start)) continue;
                  const at = fraction => start + (end - start) * fraction;
                  spans.push({
                    samplesMm: [0, 1 / 3, 2 / 3, 1].map(fraction => sample(at(fraction))),
                    validationSamples: [1 / 8, 1 / 4, 1 / 2, 3 / 4, 7 / 8].map(fraction => ({ parameter: fraction, positionMm: sample(at(fraction)) })),
                  });
                }
                if (spans.length === breaks.length - 1) cubicBezierSpans = spans;
              }
              }
            } catch { cubicBezierSpans = null; }
            if (!cubicBezierSpans) {
              const tessellation = tessellateCurve(parameter => {
                const evaluated = edge.GetPointAndTangent(parameter);
                return { point: vector(evaluated.position), tangent: directionVector(evaluated.tangent) };
              }, args.curveChordToleranceMm, args.curveChordAngleDegrees);
              totalApproximationPoints += tessellation.points.length;
              if (totalApproximationPoints > 200_000) throw new Error('SVG export exceeds the total adaptive-curve point limit');
              approximation = { pointsMm: tessellation.points, maxChordDeviationMm: tessellation.maxChordDeviationMm };
            }
          } else if (curveType !== 'Line') {
            const tessellation = tessellateCurve(parameter => {
              const evaluated = edge.GetPointAndTangent(parameter);
              return { point: vector(evaluated.position), tangent: directionVector(evaluated.tangent) };
            }, args.curveChordToleranceMm, args.curveChordAngleDegrees);
            totalApproximationPoints += tessellation.points.length;
            if (totalApproximationPoints > 200_000) throw new Error('SVG export exceeds the total adaptive-curve point limit');
            approximation = { pointsMm: tessellation.points, maxChordDeviationMm: tessellation.maxChordDeviationMm };
          }
          segments.push({
            curveType,
            startMm: vector(startEvaluation.position),
            endMm: vector(endEvaluation.position),
            lengthMm: mm(edge.FindLength().length),
            circle,
            ellipse,
            cubicBezierSpans,
            rationalConic,
            approximation,
          });
        }
        result.push({ id: wantedId, versionId: Number(versionId), closed, plane: { originMm: vector(basis.Location), normal: direction(basis.Axis) }, segments });
      }
      return result;
    }`, [], [{ ids, curveChordToleranceMm, curveChordAngleDegrees }]);
    const after = await this.state();
    if (after.documentToken !== before.documentToken || after.revision !== before.revision) {
      throw new Error("Plasticity document changed while SVG geometry was being read");
    }
    if (curves.length !== ids.length || curves.some((curve, index) => curve.id !== ids[index])) {
      throw new Error("Plasticity returned an incomplete or reordered SVG Wire set");
    }
    const referencePlane = curves[0]?.plane;
    if (!referencePlane) throw new Error("SVG export requires a planar native Wire");
    const normalLength = Math.hypot(...referencePlane.normal);
    if (!Number.isFinite(normalLength) || normalLength <= 0) throw new Error("SVG Wire has an invalid native plane normal");
    const normal = referencePlane.normal.map((value) => value / normalLength);
    const worldX = [1, 0, 0];
    const worldY = [0, 1, 0];
    const candidate = Math.abs(dot(normal, worldX)) < 0.9 ? worldX : worldY;
    const xProjection = subtract(candidate, scale(normal, dot(candidate, normal)));
    const xAxis = normalize(xProjection);
    const yAxis = cross(normal, xAxis);
    const project2 = (point) => {
      if (Math.abs(dot(subtract(point, referencePlane.originMm), normal)) > 1e-6) {
        throw new Error("All exported Wire segments must lie in one common plane");
      }
      const relative = subtract(point, referencePlane.originMm);
      const x = dot(relative, xAxis);
      const y = -dot(relative, yAxis);
      return [Object.is(x, -0) ? 0 : x, Object.is(y, -0) ? 0 : y];
    };
    const paths = [];
    const points = [];
    let lineSegments = 0;
    let circularSegments = 0;
    let fullCircles = 0;
    let fullEllipses = 0;
    let ellipticalArcs = 0;
    let cubicBezierSegments = 0;
    let approximatedSegments = 0;
    let maxChordDeviationMm = 0;
    let totalPolylinePoints = 0;
    const angle2d = (point, center) => Math.atan2(point[1] - center[1], point[0] - center[0]);
    const positiveAngle2 = (angle) => (angle % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
    for (const curve of curves) {
      if (!curve.plane) throw new Error(`SVG export requires a planar native Wire: ${curve.id}`);
      const curveNormalLength = Math.hypot(...curve.plane.normal);
      if (!Number.isFinite(curveNormalLength) || curveNormalLength <= 0) throw new Error(`SVG Wire has an invalid plane normal: ${curve.id}`);
      const curveNormal = curve.plane.normal.map((value) => value / curveNormalLength);
      if (Math.abs(Math.abs(dot(normal, curveNormal)) - 1) > 1e-9 || Math.abs(dot(subtract(curve.plane.originMm, referencePlane.originMm), normal)) > 1e-6) {
        throw new Error("All exported Wires must be coplanar");
      }
      for (const segment of curve.segments) {
        const start = project2(segment.startMm);
        const end = project2(segment.endMm);
        let exactCubicBezier = null;
        let exactRationalConic = null;
        if (segment.curveType === "BCurve" && segment.rationalConic) {
          try {
            const conic = segment.rationalConic;
            if (conic.fitSamplesMm.length === 5 && conic.validationSamplesMm.length >= 9) {
              const ellipse = fitSvgConicEllipse(conic.fitSamplesMm.map(project2));
              const validationTolerance = Math.max(1e-7, ellipse.majorRadius * 1e-9);
              const validationPoints = conic.validationSamplesMm.map(project2);
              for (const point of validationPoints) {
                const x = (point[0] - ellipse.center[0]) * ellipse.majorAxis[0] + (point[1] - ellipse.center[1]) * ellipse.majorAxis[1];
                const y = (point[0] - ellipse.center[0]) * ellipse.minorAxis[0] + (point[1] - ellipse.center[1]) * ellipse.minorAxis[1];
                if (Math.abs(Math.hypot(x / ellipse.majorRadius, y / ellipse.minorRadius) - 1) * ellipse.majorRadius > validationTolerance) {
                  throw new Error("Rational BCurve validation samples do not lie on one ellipse");
                }
              }
              const parameterAngle = (point) => Math.atan2(
                ((point[0] - ellipse.center[0]) * ellipse.minorAxis[0] + (point[1] - ellipse.center[1]) * ellipse.minorAxis[1]) / ellipse.minorRadius,
                ((point[0] - ellipse.center[0]) * ellipse.majorAxis[0] + (point[1] - ellipse.center[1]) * ellipse.majorAxis[1]) / ellipse.majorRadius
              );
              let sweep = 0;
              let direction = 0;
              for (let index = 1; index < validationPoints.length; index++) {
                const difference = parameterAngle(validationPoints[index]) - parameterAngle(validationPoints[index - 1]);
                const delta = Math.atan2(Math.sin(difference), Math.cos(difference));
                if (Math.abs(delta) >= Math.PI / 2) throw new Error("Rational BCurve ellipse sweep is under-sampled or ambiguous");
                if (Math.abs(delta) > 1e-10) {
                  const nextDirection = Math.sign(delta);
                  if (direction !== 0 && direction !== nextDirection) throw new Error("Rational BCurve reverses direction on its fitted ellipse");
                  direction = nextDirection;
                }
                sweep += delta;
              }
              const full = Math.abs(Math.abs(sweep) - 2 * Math.PI) <= 1e-6;
              if (!(Math.abs(sweep) > 1e-8) || Math.abs(sweep) > 2 * Math.PI + 1e-6) throw new Error("Rational BCurve ellipse sweep is degenerate or exceeds one turn");
              if (full && (!curve.closed || Math.hypot(end[0] - start[0], end[1] - start[1]) > validationTolerance)) {
                throw new Error("A full rational conic must be a closed native Wire");
              }
              const boundsPoints = [];
              if (full) {
                const xExtent = Math.hypot(ellipse.majorRadius * ellipse.majorAxis[0], ellipse.minorRadius * ellipse.minorAxis[0]);
                const yExtent = Math.hypot(ellipse.majorRadius * ellipse.majorAxis[1], ellipse.minorRadius * ellipse.minorAxis[1]);
                boundsPoints.push([ellipse.center[0] - xExtent, ellipse.center[1]], [ellipse.center[0] + xExtent, ellipse.center[1]], [ellipse.center[0], ellipse.center[1] - yExtent], [ellipse.center[0], ellipse.center[1] + yExtent]);
              } else {
                const tangent = [dot(conic.startTangent, xAxis), -dot(conic.startTangent, yAxis)];
                const arc = analyzeSvgEllipseArc(ellipse, start, end, tangent, 0, sweep / (2 * Math.PI), 1);
                boundsPoints.push(...arc.boundsPoints);
                exactRationalConic = { ellipse, arc, boundsPoints, full };
              }
              if (full) exactRationalConic = { ellipse, arc: null, boundsPoints, full };
            }
          } catch {
            exactRationalConic = null;
          }
        }
        if (segment.curveType === "BCurve" && segment.cubicBezierSpans) {
          const commands = [];
          const boundsPoints = [];
          let currentStart = null;
          let valid = true;
          for (const span of segment.cubicBezierSpans) {
            if (span.samplesMm.length !== 4 || span.validationSamples.length !== 5) {
              valid = false;
              break;
            }
            const samples = span.samplesMm.map(project2);
            const controls = fitSvgCubicBezier(samples);
            const validationScale = Math.max(1, ...controls.flat().map(Math.abs));
            for (const validation of span.validationSamples) {
              const actual = project2(validation.positionMm);
              const expected = evaluateSvgCubicBezier(controls, validation.parameter);
              if (Math.hypot(actual[0] - expected[0], actual[1] - expected[1]) > validationScale * 1e-10) {
                valid = false;
                break;
              }
            }
            if (!valid) break;
            const spanStart = controls[0];
            if (currentStart && Math.hypot(currentStart[0] - spanStart[0], currentStart[1] - spanStart[1]) > validationScale * 1e-10) {
              valid = false;
              break;
            }
            if (!currentStart && Math.hypot(start[0] - spanStart[0], start[1] - spanStart[1]) > validationScale * 1e-10) {
              valid = false;
              break;
            }
            if (!currentStart) currentStart = spanStart;
            commands.push(`C ${formatSvgNumber(controls[1][0])} ${formatSvgNumber(controls[1][1])} ${formatSvgNumber(controls[2][0])} ${formatSvgNumber(controls[2][1])} ${formatSvgNumber(controls[3][0])} ${formatSvgNumber(controls[3][1])}`);
            boundsPoints.push(...svgCubicBezierBoundsPoints(controls));
            currentStart = controls[3];
          }
          if (valid && commands.length > 0 && currentStart && Math.hypot(currentStart[0] - end[0], currentStart[1] - end[1]) <= Math.max(1e-8, Math.hypot(...end) * 1e-10)) {
            exactCubicBezier = { commands, boundsPoints };
          }
        }
        if (segment.curveType === "Line") {
          if (Math.hypot(end[0] - start[0], end[1] - start[1]) <= 1e-12) throw new Error("SVG export cannot include zero-length native lines");
          points.push(start, end);
          paths.push(`<path d="M ${formatSvgNumber(start[0])} ${formatSvgNumber(start[1])} L ${formatSvgNumber(end[0])} ${formatSvgNumber(end[1])}"/>`);
          lineSegments += 1;
        } else if (segment.curveType === "Circle" && segment.circle) {
          const circle = segment.circle;
          if (!Number.isFinite(circle.radiusMm) || circle.radiusMm <= 0) throw new Error("SVG circular Wire radius must be positive and finite");
          const circleNormalLength = Math.hypot(...circle.normal);
          if (!Number.isFinite(circleNormalLength) || circleNormalLength <= 0) throw new Error("SVG circular Wire has an invalid plane normal");
          const circleNormal = circle.normal.map((value) => value / circleNormalLength);
          if (Math.abs(Math.abs(dot(normal, circleNormal)) - 1) > 1e-9) throw new Error("SVG circular Wire axis must match its planar profile");
          const center = project2(circle.centerMm);
          if (circle.samplesMm.length !== 5) throw new Error("SVG circular Wire requires five exact native curve samples");
          const samples = circle.samplesMm.map(project2);
          for (const sample of samples) {
            const distance4 = Math.hypot(sample[0] - center[0], sample[1] - center[1]);
            if (Math.abs(distance4 - circle.radiusMm) > Math.max(1e-6, circle.radiusMm * 1e-8)) {
              throw new Error("Native Circle sample does not match its reported exact radius");
            }
          }
          const endpointGap = Math.hypot(end[0] - start[0], end[1] - start[1]);
          if (endpointGap <= Math.max(1e-8, circle.radiusMm * 1e-9)) {
            if (!curve.closed) throw new Error("A full circular SVG element requires a closed native Wire");
            if (Math.abs(segment.lengthMm - 2 * Math.PI * circle.radiusMm) > Math.max(1e-6, segment.lengthMm * 1e-8)) {
              throw new Error("Closed native Circle length does not match its exact radius");
            }
            points.push([center[0] - circle.radiusMm, center[1]], [center[0] + circle.radiusMm, center[1]], [center[0], center[1] - circle.radiusMm], [center[0], center[1] + circle.radiusMm]);
            paths.push(`<circle cx="${formatSvgNumber(center[0])}" cy="${formatSvgNumber(center[1])}" r="${formatSvgNumber(circle.radiusMm)}"/>`);
            circularSegments += 1;
            fullCircles += 1;
            continue;
          }
          if (Math.hypot(samples[0][0] - start[0], samples[0][1] - start[1]) > 1e-8 || Math.hypot(samples[4][0] - end[0], samples[4][1] - end[1]) > 1e-8) {
            throw new Error("Native circular Wire samples do not match its B-Rep endpoints");
          }
          const startAngle = angle2d(start, center);
          const endAngle = angle2d(end, center);
          const middleAngle = angle2d(samples[2], center);
          const ccwSweep = positiveAngle2(endAngle - startAngle);
          const middleCcwSweep = positiveAngle2(middleAngle - startAngle);
          const sweepFlag = middleCcwSweep < ccwSweep ? 1 : 0;
          const sweep = sweepFlag === 1 ? ccwSweep : 2 * Math.PI - ccwSweep;
          if (!(sweep > 1e-10 && sweep < 2 * Math.PI - 1e-10)) throw new Error("Native circular Wire sweep is degenerate or ambiguous");
          if (Math.abs(segment.lengthMm - circle.radiusMm * sweep) > Math.max(1e-6, segment.lengthMm * 1e-8)) {
            throw new Error("Native circular Wire length does not match its exact SVG arc sweep");
          }
          const largeArcFlag = sweep > Math.PI + 1e-10 ? 1 : 0;
          points.push(start, end);
          for (let quadrant = 0; quadrant < 4; quadrant++) {
            const angle = quadrant * Math.PI / 2;
            const delta = sweepFlag === 1 ? positiveAngle2(angle - startAngle) : positiveAngle2(startAngle - angle);
            if (delta <= sweep + 1e-10) points.push([center[0] + circle.radiusMm * Math.cos(angle), center[1] + circle.radiusMm * Math.sin(angle)]);
          }
          paths.push(`<path d="M ${formatSvgNumber(start[0])} ${formatSvgNumber(start[1])} A ${formatSvgNumber(circle.radiusMm)} ${formatSvgNumber(circle.radiusMm)} 0 ${largeArcFlag} ${sweepFlag} ${formatSvgNumber(end[0])} ${formatSvgNumber(end[1])}"/>`);
          circularSegments += 1;
        } else if (exactRationalConic) {
          const conic = exactRationalConic;
          points.push(...conic.boundsPoints);
          if (conic.full) {
            paths.push(`<ellipse cx="${formatSvgNumber(conic.ellipse.center[0])}" cy="${formatSvgNumber(conic.ellipse.center[1])}" rx="${formatSvgNumber(conic.ellipse.majorRadius)}" ry="${formatSvgNumber(conic.ellipse.minorRadius)}" transform="rotate(${formatSvgNumber(conic.ellipse.rotationDegrees)} ${formatSvgNumber(conic.ellipse.center[0])} ${formatSvgNumber(conic.ellipse.center[1])})" data-curve-type="BCurve" data-representation="ellipse-fit" data-validation="65-native-brep-samples"/>`);
            fullEllipses += 1;
          } else {
            if (!conic.arc) throw new Error("Validated rational conic arc lost its SVG sweep data");
            paths.push(`<path d="M ${formatSvgNumber(start[0])} ${formatSvgNumber(start[1])} A ${formatSvgNumber(conic.ellipse.majorRadius)} ${formatSvgNumber(conic.ellipse.minorRadius)} ${formatSvgNumber(conic.ellipse.rotationDegrees)} ${conic.arc.largeArcFlag} ${conic.arc.sweepFlag} ${formatSvgNumber(end[0])} ${formatSvgNumber(end[1])}" data-curve-type="BCurve" data-representation="ellipse-fit" data-validation="65-native-brep-samples"/>`);
            ellipticalArcs += 1;
          }
        } else if (exactCubicBezier) {
          points.push(...exactCubicBezier.boundsPoints);
          paths.push(`<path d="M ${formatSvgNumber(start[0])} ${formatSvgNumber(start[1])} ${exactCubicBezier.commands.join(" ")}" data-curve-type="BCurve"/>`);
          cubicBezierSegments += 1;
        } else if (segment.approximation) {
          const { pointsMm, maxChordDeviationMm: segmentDeviation } = segment.approximation;
          if (pointsMm.length < 2 || pointsMm.length > 16384 || !Number.isFinite(segmentDeviation) || segmentDeviation < 0 || segmentDeviation > curveChordToleranceMm) {
            throw new Error(`SVG approximation for ${segment.curveType} did not meet its point-count or chord-tolerance contract`);
          }
          totalPolylinePoints += pointsMm.length;
          if (totalPolylinePoints > 2e5) throw new Error("SVG export exceeds the total polyline point limit");
          const polyline = pointsMm.map(project2);
          if (Math.hypot(polyline[0][0] - start[0], polyline[0][1] - start[1]) > 1e-8 || Math.hypot(polyline.at(-1)[0] - end[0], polyline.at(-1)[1] - end[1]) > 1e-8) {
            throw new Error(`SVG approximation endpoints do not match native ${segment.curveType} B-Rep endpoints`);
          }
          if (polyline.some((point, index) => index > 0 && Math.hypot(point[0] - polyline[index - 1][0], point[1] - polyline[index - 1][1]) <= 1e-12)) {
            throw new Error(`SVG approximation for ${segment.curveType} contains a zero-length span`);
          }
          const pathData = polyline.map((point, index) => `${index === 0 ? "M" : "L"} ${formatSvgNumber(point[0])} ${formatSvgNumber(point[1])}`).join(" ");
          points.push(...polyline);
          paths.push(`<path d="${pathData}" data-curve-type="${escapeSvgAttribute(segment.curveType)}" data-approximation="adaptive-chord"/>`);
          approximatedSegments += 1;
          maxChordDeviationMm = Math.max(maxChordDeviationMm, segmentDeviation);
        } else if (segment.curveType === "Ellipse" && segment.ellipse) {
          const ellipse = fitSvgEllipse(segment.ellipse.carrierSamplesMm.map(project2));
          const parameterSpan = Math.abs(segment.ellipse.parameterEnd - segment.ellipse.parameterStart);
          const isSingleClosedEllipse = curve.closed && curve.segments.length === 1 && Math.abs(parameterSpan - segment.ellipse.parameterPeriod) <= segment.ellipse.parameterPeriod * 1e-8;
          if (isSingleClosedEllipse) {
            if (Math.hypot(end[0] - start[0], end[1] - start[1]) > Math.max(1e-7, ellipse.majorRadius * 1e-8)) {
              throw new Error("Closed native Ellipse endpoints do not meet");
            }
            const xExtent = Math.hypot(ellipse.majorRadius * ellipse.majorAxis[0], ellipse.minorRadius * ellipse.minorAxis[0]);
            const yExtent = Math.hypot(ellipse.majorRadius * ellipse.majorAxis[1], ellipse.minorRadius * ellipse.minorAxis[1]);
            points.push(
              [ellipse.center[0] - xExtent, ellipse.center[1]],
              [ellipse.center[0] + xExtent, ellipse.center[1]],
              [ellipse.center[0], ellipse.center[1] - yExtent],
              [ellipse.center[0], ellipse.center[1] + yExtent]
            );
            paths.push(`<ellipse cx="${formatSvgNumber(ellipse.center[0])}" cy="${formatSvgNumber(ellipse.center[1])}" rx="${formatSvgNumber(ellipse.majorRadius)}" ry="${formatSvgNumber(ellipse.minorRadius)}" transform="rotate(${formatSvgNumber(ellipse.rotationDegrees)} ${formatSvgNumber(ellipse.center[0])} ${formatSvgNumber(ellipse.center[1])})"/>`);
            fullEllipses += 1;
          } else {
            const startTangent = [
              dot(segment.ellipse.startTangent, xAxis),
              -dot(segment.ellipse.startTangent, yAxis)
            ];
            const arc = analyzeSvgEllipseArc(
              ellipse,
              start,
              end,
              startTangent,
              segment.ellipse.parameterStart,
              segment.ellipse.parameterEnd,
              segment.ellipse.parameterPeriod
            );
            points.push(...arc.boundsPoints);
            paths.push(`<path d="M ${formatSvgNumber(start[0])} ${formatSvgNumber(start[1])} A ${formatSvgNumber(ellipse.majorRadius)} ${formatSvgNumber(ellipse.minorRadius)} ${formatSvgNumber(ellipse.rotationDegrees)} ${arc.largeArcFlag} ${arc.sweepFlag} ${formatSvgNumber(end[0])} ${formatSvgNumber(end[1])}" data-curve-type="Ellipse"/>`);
            ellipticalArcs += 1;
          }
        } else {
          throw new Error(`SVG export encountered an unsupported native curve: ${segment.curveType}`);
        }
      }
    }
    if (paths.length === 0 || paths.length > 1e5) throw new Error("SVG export requires between 1 and 100000 native curve segments");
    const min = [Infinity, Infinity];
    const max = [-Infinity, -Infinity];
    for (const [x, y] of points) {
      min[0] = Math.min(min[0], x);
      min[1] = Math.min(min[1], y);
      max[0] = Math.max(max[0], x);
      max[1] = Math.max(max[1], y);
    }
    const size = [max[0] - min[0], max[1] - min[1]];
    if (size[0] <= 0 || size[1] <= 0) throw new Error("SVG export requires nonzero width and height");
    const strokeWidthMm = 0.2;
    const paddingMm = strokeWidthMm / 2;
    const pageSizeMm = [size[0] + strokeWidthMm, size[1] + strokeWidthMm];
    const viewBox = [min[0] - paddingMm, min[1] - paddingMm, pageSizeMm[0], pageSizeMm[1]].map(formatSvgNumber).join(" ");
    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${formatSvgNumber(pageSizeMm[0])}mm" height="${formatSvgNumber(pageSizeMm[1])}mm" viewBox="${viewBox}">
<g fill="none" stroke="#000000" stroke-width="${formatSvgNumber(strokeWidthMm)}" stroke-linecap="round" stroke-linejoin="round">
${paths.join("\n")}
</g>
</svg>
`;
    if (Buffer.byteLength(svg) > 16 * 1024 * 1024) throw new Error("SVG export exceeds the 16 MiB output limit");
    await (0, import_promises.mkdir)((0, import_node_path.dirname)(output), { recursive: true });
    const staging = await (0, import_promises.mkdtemp)((0, import_node_path.join)((0, import_node_path.dirname)(output), ".plasticity-svg-"));
    const temporary = (0, import_node_path.join)(staging, "geometry.svg");
    try {
      await (0, import_promises.writeFile)(temporary, svg, { flag: "wx" });
      await (0, import_promises.copyFile)(temporary, output, import_node_fs.constants.COPYFILE_EXCL);
      return { path: output, bytes: Buffer.byteLength(svg), bodies: curves.length, lineSegments, circularSegments, fullCircles, fullEllipses, ellipticalArcs, cubicBezierSegments, approximatedSegments, maxChordDeviationMm, curveChordToleranceMm, curveChordAngleDegrees, sourceUnits: "millimeter", boundsMm: { min, max, size }, pageSizeMm };
    } finally {
      await (0, import_promises.rm)(temporary, { force: true }).catch(() => void 0);
      await (0, import_promises.rmdir)(staging).catch(() => void 0);
    }
  }
  async exportHiddenLineSvg(ids, outputPath, revision, curveChordToleranceMm = 0.05, curveChordAngleDegrees = 5, marginMm = 1) {
    const before = await this.assertRevision(revision);
    requireHiddenLineBodies(before, ids);
    if (!Number.isFinite(curveChordToleranceMm) || curveChordToleranceMm <= 0 || curveChordToleranceMm > 5) {
      throw new Error("Hidden-line curve chord tolerance must be within (0, 5] mm");
    }
    if (!Number.isFinite(curveChordAngleDegrees) || curveChordAngleDegrees <= 0 || curveChordAngleDegrees > 30) {
      throw new Error("Hidden-line curve chord angle must be within (0, 30] degrees");
    }
    if (!Number.isFinite(marginMm) || marginMm < 0 || marginMm > 1e3) {
      throw new Error("Hidden-line SVG margin must be between 0 and 1000 mm");
    }
    const output = (0, import_node_path.resolve)(outputPath);
    if ((0, import_node_path.extname)(output).toLowerCase() !== ".svg") throw new Error("Hidden-line SVG output must end in .svg");
    await assertAbsent(output);
    const projection = await this.runtime.readNative(nativeFunction`async function (Factory, Vector2, args) {
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const views = args.ids.map(wantedId => {
        for (const [versionId, item] of nativeApi.geo.geometryModel) {
          if (nativeApi.db.lookupStableId(versionId) !== wantedId) continue;
          if (item.view?.constructor?.name !== 'Solid') throw new Error('Hidden-line SVG export requires native Solid bodies: ' + wantedId);
          return item.view;
        }
        throw new Error('Unknown current Solid ID: ' + wantedId);
      });
      const factory = new Factory(this);
      try {
        factory.items = views;
        factory.includeBackgroundImage = false;
        factory.useMaterialColors = false;
        factory.curveChordTolerance = args.curveChordTolerance;
        factory.curveChordAngleDegrees = args.curveChordAngleDegrees;
        const bodyData = factory.collectBodyData();
        const viewport = Array.from(this.viewports)[0];
        if (!viewport?.camera) throw new Error('Plasticity viewport camera is unavailable');
        const camera = viewport.camera.clone();
        if (!camera.isOrthographicCamera) throw new Error('Native hidden-line SVG export requires an orthographic Plasticity view');
        camera.updateMatrixWorld(true);
        camera.updateProjectionMatrix();
        const horizontalSpan = camera.right - camera.left;
        const verticalSpan = camera.top - camera.bottom;
        if (!(horizontalSpan > 0) || !(verticalSpan > 0)) throw new Error('Plasticity orthographic camera has invalid bounds');
        const resolutionX = 2048;
        const resolutionY = Math.max(1, Math.round(resolutionX * verticalSpan / horizontalSpan));
        const resolution = new Vector2(resolutionX, resolutionY);
        const projected = await factory.generator.generate(camera, resolution, bodyData.bodyIds, factory, bodyData.transforms);
        if (!projected?.geo || !ArrayBuffer.isView(projected.geo) || !Array.isArray(projected.segments)) {
          throw new Error('Plasticity returned an invalid native hidden-line projection');
        }
        if (projected.geo.length > 600_000 || projected.segments.length > 100_000) {
          throw new Error('Native hidden-line projection exceeds the MCP output limit');
        }
        const matrix = camera.projectionMatrix.elements;
        const p00 = Math.abs(matrix[0]);
        const p11 = Math.abs(matrix[5]);
        if (!(p00 > 0) || !(p11 > 0)) throw new Error('Plasticity orthographic projection matrix is degenerate');
        return {
          positions: Array.from(projected.geo),
          segments: projected.segments.map(segment => ({
            bodyIndex: Number(segment.bodyIndex),
            category: String(segment.category),
            offset: Number(segment.offset),
            count: Number(segment.count),
          })),
          scaleXmmPerPixel: 2000 / (p00 * resolutionX),
          scaleYmmPerPixel: 2000 / (p11 * resolutionY),
          cameraType: camera.isOrthographicCamera ? 'OrthographicCamera' : camera.constructor.name,
        };
      } finally {
        factory.dispose?.();
      }
    }`, ["ExportHiddenLineFactory", "Vector2"], [{
      ids,
      curveChordTolerance: millimetersToMeters(curveChordToleranceMm),
      curveChordAngleDegrees
    }], NATIVE_STATE_READ_TIMEOUT_MS);
    const after = await this.state();
    if (after.documentToken !== before.documentToken || after.revision !== before.revision) {
      throw new Error("Plasticity document changed while its hidden-line projection was being generated");
    }
    if (projection.cameraType !== "OrthographicCamera") throw new Error("Plasticity did not return an orthographic hidden-line projection");
    const svg = serializeHiddenLineSvg({
      positions: projection.positions,
      segments: projection.segments,
      scaleXmmPerPixel: projection.scaleXmmPerPixel,
      scaleYmmPerPixel: projection.scaleYmmPerPixel,
      marginMm
    });
    const minimum = [Infinity, Infinity];
    const maximum = [-Infinity, -Infinity];
    for (const segment of projection.segments) {
      for (let point = 0; point < segment.count; point += 1) {
        const index = segment.offset + point * 2;
        const x = projection.positions[index] * projection.scaleXmmPerPixel;
        const y = -projection.positions[index + 1] * projection.scaleYmmPerPixel;
        minimum[0] = Math.min(minimum[0], x);
        minimum[1] = Math.min(minimum[1], y);
        maximum[0] = Math.max(maximum[0], x);
        maximum[1] = Math.max(maximum[1], y);
      }
    }
    const size = [maximum[0] - minimum[0], maximum[1] - minimum[1]];
    await (0, import_promises.mkdir)((0, import_node_path.dirname)(output), { recursive: true });
    const staging = await (0, import_promises.mkdtemp)((0, import_node_path.join)((0, import_node_path.dirname)(output), ".plasticity-hidden-line-svg-"));
    const temporary = (0, import_node_path.join)(staging, "projection.svg");
    try {
      await (0, import_promises.writeFile)(temporary, svg, { flag: "wx" });
      await (0, import_promises.copyFile)(temporary, output, import_node_fs.constants.COPYFILE_EXCL);
      return {
        path: output,
        bytes: Buffer.byteLength(svg),
        bodies: ids.length,
        segments: projection.segments.length,
        visibleSegments: projection.segments.filter((segment) => !segment.category.includes("Hidden")).length,
        hiddenSegments: projection.segments.filter((segment) => segment.category.includes("Hidden")).length,
        sourceUnits: "millimeter",
        projection: "native-orthographic",
        projectedBoundsMm: {
          min: [0, 0],
          max: size,
          size
        },
        curveChordToleranceMm,
        curveChordAngleDegrees
      };
    } finally {
      await (0, import_promises.rm)(temporary, { force: true }).catch(() => void 0);
      await (0, import_promises.rmdir)(staging).catch(() => void 0);
    }
  }
  async importStep(inputPath, revision) {
    if (revision) await this.assertRevision(revision);
    const input = await (0, import_promises.realpath)((0, import_node_path.resolve)(inputPath));
    if (![".step", ".stp"].includes((0, import_node_path.extname)(input).toLowerCase())) throw new Error("STEP input must end in .step or .stp");
    if (!(await (0, import_promises.stat)(input)).isFile()) throw new Error("STEP input must be a regular file");
    await this.runtime.mutate(`async function (Factory, Command, args) {
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(this);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.filePath = args.path;
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["ExchangeImportFactory", "ImportCommand"], [{ path: input }], LONG_NATIVE_IMPORT_TIMEOUT_MS);
    return await this.state(LONG_NATIVE_IMPORT_TIMEOUT_MS);
  }
  async importSvg(inputPath, sourceUnit, revision) {
    await this.assertRevision(revision);
    const input = await (0, import_promises.realpath)((0, import_node_path.resolve)(inputPath));
    if ((0, import_node_path.extname)(input).toLowerCase() !== ".svg") throw new Error("SVG input must end in .svg");
    const metadata = await (0, import_promises.stat)(input);
    if (!metadata.isFile()) throw new Error("SVG input must be a regular file");
    if (metadata.size === 0) throw new Error("SVG input must not be empty");
    await this.runtime.mutate(`async function (Factory, Command, args) {
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(this);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.filePath = args.path;
          factory.unit = args.sourceUnit;
          const result = await factory.commit();
          const created = Array.isArray(result) ? result : [result].filter(Boolean);
          if (created.length === 0 || !created.every(item => item?.constructor?.name === 'Wire')) {
            throw new Error('Plasticity did not create editable native Wires for the complete SVG import');
          }
          return result;
        } catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["VectorImportFactory", "ImportCommand"], [{ path: input, sourceUnit }]);
    return await this.state();
  }
  async importReferenceMesh(inputPath, sourceUnit, revision) {
    await this.assertRevision(revision);
    const input = await (0, import_promises.realpath)((0, import_node_path.resolve)(inputPath));
    const extension = (0, import_node_path.extname)(input).toLowerCase();
    if (extension !== ".stl" && extension !== ".obj") {
      throw new Error("Reference mesh input must end in .stl or .obj");
    }
    const metadata = await (0, import_promises.stat)(input);
    if (!metadata.isFile()) throw new Error("Reference mesh input must be a regular file");
    if (metadata.size === 0) throw new Error("Reference mesh input must not be empty");
    await this.runtime.mutate(nativeFunction`async function (Factory, Command, args) {
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(this);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.filePath = args.path;
          factory.unit = args.sourceUnit;
          const result = await factory.commit();
          const created = Array.isArray(result) ? result : [result].filter(Boolean);
          if (created.length === 0 || !created.every(item => nativeApi.isReferenceMesh(item))) {
            throw new Error('Plasticity did not create reference mesh objects for the complete import');
          }
          return result;
        } catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["MeshImportFactory", "ImportCommand"], [{ path: input, sourceUnit }]);
    return await this.state();
  }
  async importReference3mf(inputPath, revision) {
    await this.assertRevision(revision);
    const input = await (0, import_promises.realpath)((0, import_node_path.resolve)(inputPath));
    if ((0, import_node_path.extname)(input).toLowerCase() !== ".3mf") throw new Error("Reference mesh input must end in .3mf");
    const source = await (0, import_promises.open)(input, import_node_fs.constants.O_RDONLY | import_node_fs.constants.O_NOFOLLOW);
    try {
      const metadata = await source.stat();
      if (!metadata.isFile()) throw new Error("Reference 3MF input must be a regular file");
      if (metadata.size === 0) throw new Error("Reference 3MF input must not be empty");
      if (metadata.size > MAX_REFERENCE_THREE_MF_ARCHIVE_BYTES) throw new Error(`Reference 3MF input exceeds ${MAX_REFERENCE_THREE_MF_ARCHIVE_BYTES} bytes`);
      const archive = Buffer.alloc(metadata.size);
      let position = 0;
      while (position < archive.length) {
        const { bytesRead } = await source.read(archive, position, archive.length - position, position);
        if (bytesRead === 0) throw new Error("Reference 3MF input changed while it was being read");
        position += bytesRead;
      }
      const overflow = Buffer.alloc(1);
      if ((await source.read(overflow, 0, 1, position)).bytesRead !== 0) throw new Error("Reference 3MF input grew beyond its validated size");
      validateReferenceThreeMfArchive(archive);
    } finally {
      await source.close();
    }
    await this.runtime.mutate(`async function (ImporterExporter, Command, args) {
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(this);
      command.remember = false;
      command.execute = async function () {
        try { return await new ImporterExporter(editor).import3mf(args.path); }
        catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["ImporterExporter", "ImportCommand"], [{ path: input }], LONG_NATIVE_IMPORT_TIMEOUT_MS);
    return await this.state(LONG_NATIVE_IMPORT_TIMEOUT_MS);
  }
  async importParasolid(inputPath, revision) {
    if (revision) await this.assertRevision(revision);
    const input = await (0, import_promises.realpath)((0, import_node_path.resolve)(inputPath));
    const extension = (0, import_node_path.extname)(input).toLowerCase();
    if (extension !== ".x_t" && extension !== ".x_b") throw new Error("Parasolid input must end in .x_t or .x_b");
    await validateParasolidPath(input, "Parasolid input");
    await this.runtime.mutate(`async function (Factory, Command, args) {
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const editor = this;
      let failure;
      const command = new Command(this);
      command.remember = false;
      command.execute = async function () {
        try {
          const factory = new Factory(editor).resource(this);
          factory.filePath = args.path;
          return await factory.commit();
        } catch (error) { failure = error; throw error; }
      };
      await this.exec(command);
      if (failure) throw failure;
    }`, ["ParasolidImportFactory", "ImportCommand"], [{ path: input }], LONG_NATIVE_IMPORT_TIMEOUT_MS);
    return await this.state(LONG_NATIVE_IMPORT_TIMEOUT_MS);
  }
  async saveCopy(outputPath) {
    const output = (0, import_node_path.resolve)(outputPath);
    if ((0, import_node_path.extname)(output).toLowerCase() !== ".plasticity") throw new Error("Output must end in .plasticity");
    await assertAbsent(output);
    await (0, import_promises.mkdir)((0, import_node_path.dirname)(output), { recursive: true });
    const staging = await (0, import_promises.mkdtemp)((0, import_node_path.join)((0, import_node_path.dirname)(output), ".plasticity-save-"));
    const temporary = (0, import_node_path.join)(staging, "document.plasticity");
    try {
      await this.runtime.mutate(`async function (path) { if (this.executor.isBusy) throw new Error('Plasticity is busy'); await this.saver.save(path); }`, [], [temporary]);
      const header = await (0, import_promises.readFile)(temporary);
      if (header.length < 24 || header.subarray(0, 10).toString() !== "plasticity") throw new Error("Plasticity produced an invalid document");
      await (0, import_promises.copyFile)(temporary, output, import_node_fs.constants.COPYFILE_EXCL);
      return { path: output, bytes: header.length };
    } finally {
      if (!this.runtime.isUncertain()) {
        await (0, import_promises.rm)(temporary, { force: true }).catch(() => void 0);
        await (0, import_promises.rmdir)(staging).catch(() => void 0);
      }
    }
  }
  async openDocument(inputPath, backupPath, revision) {
    await this.assertRevision(revision);
    const input = await (0, import_promises.realpath)((0, import_node_path.resolve)(inputPath));
    if ((0, import_node_path.extname)(input).toLowerCase() !== ".plasticity") throw new Error("Input must end in .plasticity");
    const header = await (0, import_promises.readFile)(input);
    if (header.length < 24 || header.subarray(0, 10).toString() !== "plasticity") throw new Error("Input is not a valid Plasticity document");
    await this.saveCopy(backupPath);
    const opened = await this.runtime.mutate(`async function (args) {
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      // A raw saver copy does not clear the native unsaved-changes prompt.
      // Save through the editor lifecycle at the explicit backup path, never
      // over the previous document. On open failure this remains the saved copy.
      this.document.filename = args.backup;
      await this.save();
      // The native open path also replaces the scene and resets document history.
      // Committing OpenFileFactory directly skips that lifecycle.
      await this.open(args.path);
      return { filename: this.document.filename };
    }`, [], [{ path: input, backup: await (0, import_promises.realpath)((0, import_node_path.resolve)(backupPath)) }], LONG_NATIVE_IMPORT_TIMEOUT_MS);
    if (await (0, import_promises.realpath)(opened.filename) !== input) throw new Error("Plasticity did not open the requested document");
    return await this.state(LONG_NATIVE_IMPORT_TIMEOUT_MS);
  }
  async screenshot(outputPath, captureMode = "window") {
    if (captureMode !== "window" && captureMode !== "viewport") throw new Error("Unsupported screenshot capture mode");
    const output = (0, import_node_path.resolve)(outputPath);
    if ((0, import_node_path.extname)(output).toLowerCase() !== ".png") throw new Error("Screenshot output must end in .png");
    await assertAbsent(output);
    await (0, import_promises.mkdir)((0, import_node_path.dirname)(output), { recursive: true });
    let viewport;
    let frame;
    if (captureMode === "viewport") {
      viewport = await this.runtime.read(NATIVE_VIEWPORT_CAPTURE);
      if (!viewport || viewport.freshFrame !== true || typeof viewport.data !== "string" || typeof viewport.rendererHidden !== "boolean") {
        throw new Error("Native viewport freshness verification failed");
      }
      frame = viewport.data;
    } else {
      await this.runtime.cdp("Page.bringToFront");
      const hidden = await this.runtime.read("function () { return document.hidden; }");
      if (hidden) throw new Error("Plasticity renderer is hidden; activate Plasticity and uncover its window, or explicitly use captureMode=viewport for a fresh WebGL frame without HTML overlays");
      frame = await this.runtime.captureScreenshot();
    }
    const data = Buffer.from(frame, "base64");
    const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    if (data.length < 24 || !data.subarray(0, 8).equals(pngSignature) || data.toString("ascii", 12, 16) !== "IHDR" || data.readUInt32BE(16) < 1 || data.readUInt32BE(20) < 1) {
      throw new Error("Plasticity returned an invalid PNG screencast frame");
    }
    if (viewport && (data.readUInt32BE(16) !== viewport.width || data.readUInt32BE(20) !== viewport.height)) {
      throw new Error("Native viewport PNG dimensions do not match the rendered canvas");
    }
    await (0, import_promises.writeFile)(output, data, { flag: "wx" });
    return { path: output, bytes: data.length, ...viewport ? { captureMode: "viewport", freshFrame: true, rendererHidden: viewport.rendererHidden, width: viewport.width, height: viewport.height } : {} };
  }
  async setView(view, fit) {
    return await this.runtime.read(nativeFunction`async function (args) {
      if (this.executor.isBusy) throw new Error('Plasticity is busy');
      const viewport = Array.from(this.viewports)[0];
      if (!viewport) throw new Error('Plasticity viewport is unavailable');
      if (args.view === 'isometric') {
        const camera = viewport.camera.clone();
        camera.position.copy(viewport.camera.target).add(camera.position.clone().set(1, -1, 1));
        camera.lookAt(viewport.camera.target);
        viewport.orbitControls.setQuaternion(camera.quaternion);
      } else {
        await viewport.navigateToOrientation(({ front: 4, back: 1, left: 3, right: 0, top: 2, bottom: 5 })[args.view]);
      }
      if (args.fit) {
        const bounds = [...nativeApi.geo.geometryModel].map(([, item]) => item.model?.FindBox?.()).filter(Boolean);
        if (bounds.length) {
          const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
          for (const box of bounds) for (let i = 0; i < 3; i++) {
            min[i] = Math.min(min[i], [box.min.x, box.min.y, box.min.z][i]);
            max[i] = Math.max(max[i], [box.max.x, box.max.y, box.max.z][i]);
          }
          const center = viewport.camera.target.clone().fromArray(min.map((value, i) => (value + max[i]) / 2));
          const radius = Math.max(1e-6, Math.hypot(...max.map((value, i) => value - min[i])) / 2);
          const camera = viewport.camera;
          const controls = viewport.orbitControls;
          const halfVerticalFov = camera.perspective.fov * Math.PI / 360;
          const halfHorizontalFov = Math.atan(Math.tan(halfVerticalFov) * camera.aspect);
          const limitingFov = Math.min(halfVerticalFov, halfHorizontalFov);
          const distance = limitingFov > 0 ? radius / Math.sin(limitingFov) * 1.4 : radius * 3;
          controls.target.copy(center);
          controls.targetEnd.copy(center);
          controls.focalOffset.set(0, 0, 0);
          controls.focalOffsetEnd.set(0, 0, 0);
          controls.radius = controls.radiusEnd = distance;
          const width = camera.orthographic.right - camera.orthographic.left;
          const height = camera.orthographic.top - camera.orthographic.bottom;
          const zoom = Math.min(width, height) / (radius * 2 * 1.4);
          controls.zoom = controls.zoomEnd = zoom;
          camera.zoom = zoom;
          controls.setNeedsUpdate();
          controls.update(1 / 60);
          camera.updateProjectionMatrix();
        }
      }
      viewport.setNeedsRender();
      for (const tag of this.__plasticityMcpDistanceOverlays?.values() ?? []) tag.refreshLabels?.();
      return { position: viewport.camera.position.toArray(), target: viewport.camera.target.toArray(), mode: viewport.camera.mode };
    }`, [{ view, fit }]);
  }
  async assertCurveControlPointReferences(points, revision) {
    await this.assertRevision(revision);
    if (points.length === 0) throw new Error("At least one curve control point is required");
    const keys = points.map((point) => `${point.bodyId}:${point.kind}:${point.pointId}`);
    if (new Set(keys).size !== keys.length) throw new Error("Curve control point references must be unique");
    const bodyIds = [...new Set(points.map((point) => point.bodyId))];
    const inventory = await this.listCurveControlPoints(bodyIds, revision);
    const available = new Set(inventory.curves.flatMap((curve) => [
      ...curve.boundaryVertices.map((point) => `${curve.id}:vertex:${point.reference.pointId}`),
      ...curve.interiorControlPoints.map((point) => `${curve.id}:control-point:${point.reference.pointId}`)
    ]));
    const missing = keys.filter((key) => !available.has(key));
    if (missing.length > 0) throw new Error(`Unknown current curve control point references: ${missing.join(", ")}`);
    return inventory;
  }
  async assertRevision(expected) {
    const current = await this.state();
    if (current.revision !== expected) throw new Error(`Stale reference: expected revision ${expected}, current revision is ${current.revision}`);
    return current;
  }
};
function toMeters(vector) {
  return vector.map(millimetersToMeters);
}
function requirePositiveFinite3(value, label) {
  if (!Number.isFinite(value) || value <= 0) throw new Error(`${label} must be a positive finite number`);
}
function threePointCircleGeometry(first, second, third, label) {
  const firstToSecond = subtract(second, first);
  const firstToThird = subtract(third, first);
  const firstSquared = dot(firstToSecond, firstToSecond);
  const secondSquared = dot(firstToThird, firstToThird);
  if (firstSquared <= 1e-18 || secondSquared <= 1e-18 || dot(subtract(third, second), subtract(third, second)) <= 1e-18) {
    throw new Error(`${label} points must be distinct`);
  }
  const planeVector = cross(firstToSecond, firstToThird);
  const planeSquared = dot(planeVector, planeVector);
  if (Math.sqrt(planeSquared) <= 1e-9) throw new Error(`${label} points are collinear or too close to collinear`);
  const centerOffset = scale(add(
    scale(cross(firstToThird, planeVector), firstSquared),
    scale(cross(planeVector, firstToSecond), secondSquared)
  ), 1 / (2 * planeSquared));
  const center = add(first, centerOffset);
  return {
    center,
    normal: normalize(planeVector, `${label} plane normal`)
  };
}
function requireResolution(resolution) {
  if (resolution.status === "resolved") return resolution.value;
  if (resolution.status === "ambiguous") throw new Error(`Geometry reference is ambiguous: ${resolution.matches} matches`);
  throw new Error(resolution.reason);
}
function summarizeFaceDraftSamples(entry, pullDirection, minimumDraftDeg) {
  if (entry.samples.length === 0) throw new Error(`Native face draft samples are empty for ${entry.face.bodyId}:${entry.face.faceId}`);
  const classified = entry.samples.map((sample) => {
    if (sample.positionMm.length !== 3 || !sample.positionMm.every(Number.isFinite)) {
      throw new Error(`Native face draft position is invalid for ${entry.face.bodyId}:${entry.face.faceId}`);
    }
    const normal = normalize(sample.normal, "Native face draft normal");
    const signedDraftDeg = Math.asin(Math.max(-1, Math.min(1, dot(normal, pullDirection)))) * 180 / Math.PI;
    const classification2 = signedDraftDeg >= minimumDraftDeg ? "positive" : signedDraftDeg <= -minimumDraftDeg ? "negative" : "neutral";
    return { positionMm: sample.positionMm, normal, signedDraftDeg, classification: classification2 };
  });
  let minimum = classified[0];
  let maximum = classified[0];
  let minimumAbsoluteDraftDeg = Math.abs(classified[0].signedDraftDeg);
  let maximumAbsoluteDraftDeg = minimumAbsoluteDraftDeg;
  const sampleCounts = { positive: 0, negative: 0, neutral: 0 };
  for (const sample of classified) {
    if (sample.signedDraftDeg < minimum.signedDraftDeg) minimum = sample;
    if (sample.signedDraftDeg > maximum.signedDraftDeg) maximum = sample;
    minimumAbsoluteDraftDeg = Math.min(minimumAbsoluteDraftDeg, Math.abs(sample.signedDraftDeg));
    maximumAbsoluteDraftDeg = Math.max(maximumAbsoluteDraftDeg, Math.abs(sample.signedDraftDeg));
    sampleCounts[sample.classification] += 1;
  }
  const occupied = Object.keys(sampleCounts).filter((key) => sampleCounts[key] > 0);
  const classification = occupied.length === 1 ? occupied[0] : "mixed";
  return {
    face: entry.face,
    bodyVersionId: entry.bodyVersionId,
    surfaceType: entry.surfaceType,
    measurementSource: "native-brep-face-normal-grid",
    classification,
    sampleCount: classified.length,
    sampleCounts,
    minimumSignedDraft: { valueDeg: minimum.signedDraftDeg, positionMm: minimum.positionMm, normal: minimum.normal },
    maximumSignedDraft: { valueDeg: maximum.signedDraftDeg, positionMm: maximum.positionMm, normal: maximum.normal },
    minimumAbsoluteDraftDeg,
    maximumAbsoluteDraftDeg
  };
}
function leastParallelWorldAxis(normal) {
  const axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  return axes.reduce((best, candidate) => Math.abs(dot(candidate, normal)) < Math.abs(dot(best, normal)) ? candidate : best);
}
function requireVertexReference(state, reference, name) {
  const body = state.bodies.find((candidate) => candidate.id === reference.bodyId);
  if (!body?.vertices?.some((vertex) => vertex.id === reference.vertexId)) {
    throw new Error(`${name} must reference a current native B-Rep vertex`);
  }
}
function requireInstanceIds(state, ids) {
  if (ids.length === 0 || new Set(ids).size !== ids.length) {
    throw new Error("Instance IDs must be a nonempty unique list");
  }
  const current = new Set((state.instances ?? []).map((instance) => instance.id));
  const missing = ids.filter((id) => !current.has(id));
  if (missing.length > 0) throw new Error(`Unknown current native instance IDs: ${missing.join(", ")}`);
}
function requireReferenceMeshIds(state, ids) {
  if (ids.length === 0 || new Set(ids).size !== ids.length) {
    throw new Error("Reference mesh IDs must be a nonempty unique list");
  }
  const current = new Set((state.referenceMeshes ?? []).map((mesh) => mesh.id));
  const missing = ids.filter((id) => !current.has(id));
  if (missing.length > 0) throw new Error(`Unknown current reference mesh IDs: ${missing.join(", ")}`);
}
function requireGroupIds(state, ids, allowRoot) {
  if (ids.length === 0 || new Set(ids).size !== ids.length) {
    throw new Error("Group IDs must be a nonempty unique list");
  }
  if (!allowRoot && ids.includes(0)) throw new Error("The root Scene group is protected");
  const current = new Set((state.groups ?? []).map((group) => group.id));
  const missing = ids.filter((id) => !current.has(id));
  if (missing.length > 0) throw new Error(`Unknown current group IDs: ${missing.join(", ")}`);
}
function requireGroupSelection(state, bodyIds, instanceIds, referenceMeshIds, groupIds, allowRoot = false) {
  if (bodyIds.length + instanceIds.length + referenceMeshIds.length + groupIds.length === 0) {
    throw new Error("A group operation requires at least one body, instance, reference mesh, or group ID");
  }
  if (new Set(bodyIds).size !== bodyIds.length) throw new Error("Body IDs must be unique");
  if (new Set(instanceIds).size !== instanceIds.length) throw new Error("Instance IDs must be unique");
  if (new Set(referenceMeshIds).size !== referenceMeshIds.length) throw new Error("Reference mesh IDs must be unique");
  if (new Set(groupIds).size !== groupIds.length) throw new Error("Group IDs must be unique");
  const currentBodies = new Set(state.bodies.map((body) => body.id));
  const missingBodies = bodyIds.filter((id) => !currentBodies.has(id));
  if (missingBodies.length > 0) throw new Error(`Unknown current body IDs: ${missingBodies.join(", ")}`);
  if (instanceIds.length > 0) requireInstanceIds(state, instanceIds);
  if (referenceMeshIds.length > 0) requireReferenceMeshIds(state, referenceMeshIds);
  if (groupIds.length > 0) requireGroupIds(state, groupIds, allowRoot);
}
function requireMeshExportBodies(state, ids, format = "3MF") {
  if (ids.length === 0 || new Set(ids).size !== ids.length) throw new Error(`${format} body IDs must be a nonempty unique list`);
  const bodies = new Map(state.bodies.map((body) => [body.id, body]));
  const missing = ids.filter((id) => !bodies.has(id));
  if (missing.length > 0) throw new Error(`Unknown current body IDs: ${missing.join(", ")}`);
  const invalid = ids.filter((id) => {
    const type = bodies.get(id).type;
    return type !== "Solid" && type !== "Sheet";
  });
  if (invalid.length > 0) throw new Error(`${format} export requires current Solid or Sheet bodies: ${invalid.join(", ")}`);
}
function formatSvgNumber(value) {
  if (!Number.isFinite(value)) throw new Error("SVG coordinates must be finite");
  const rounded = Number(value.toFixed(12));
  return Object.is(rounded, -0) ? "0" : String(rounded);
}
function escapeSvgAttribute(value) {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll("'", "&apos;");
}
function requireWireBodyIds(state, ids) {
  if (ids.length === 0 || new Set(ids).size !== ids.length) {
    throw new Error("Wire IDs must be a nonempty unique list");
  }
  const bodies = new Map(state.bodies.map((body) => [body.id, body]));
  const missing = ids.filter((id) => !bodies.has(id));
  if (missing.length > 0) throw new Error(`Unknown current Wire ID: ${missing.join(", ")}`);
  const invalid = ids.filter((id) => bodies.get(id).type !== "Wire");
  if (invalid.length > 0) throw new Error(`Curve selection accepts current Wire IDs only: ${invalid.join(", ")}`);
}
function requireHiddenLineBodies(state, ids) {
  if (ids.length === 0 || ids.length > 128 || new Set(ids).size !== ids.length) {
    throw new Error("Hidden-line body IDs must be a nonempty unique list of at most 128 bodies");
  }
  const bodies = new Map(state.bodies.map((body) => [body.id, body]));
  const missing = ids.filter((id) => !bodies.has(id));
  if (missing.length > 0) throw new Error(`Unknown current body IDs: ${missing.join(", ")}`);
  const invalid = ids.filter((id) => bodies.get(id).type !== "Solid");
  if (invalid.length > 0) throw new Error(`Hidden-line export requires current native Solid bodies: ${invalid.join(", ")}`);
}
function requireCadExportBodies(state, ids, format) {
  if (ids.length === 0 || new Set(ids).size !== ids.length) {
    throw new Error(`${format} body IDs must be a nonempty unique list`);
  }
  const current = new Set(state.bodies.map((body) => body.id));
  const missing = ids.filter((id) => !current.has(id));
  if (missing.length > 0) throw new Error(`Unknown current body IDs: ${missing.join(", ")}`);
}
async function validateParasolidPath(path, label) {
  const handle = await (0, import_promises.open)(path, import_node_fs.constants.O_RDONLY | import_node_fs.constants.O_NOFOLLOW);
  try {
    const file = await handle.stat();
    if (!file.isFile()) throw new Error(`${label} must be a regular file`);
    const bytes = Buffer.alloc(Math.min(file.size, 512));
    const { bytesRead } = await handle.read(bytes, 0, bytes.length, 0);
    const header = bytes.subarray(0, bytesRead).toString("latin1");
    if (file.size < 96 || !header.startsWith("**") || !header.includes("PARASOLID")) {
      throw new Error("Plasticity produced or received an invalid Parasolid file");
    }
    return file.size;
  } finally {
    await handle.close();
  }
}
function groupContains(state, ancestorId, candidateId) {
  const groups = new Map((state.groups ?? []).map((group) => [group.id, group]));
  const pending = [...groups.get(ancestorId)?.childGroupIds ?? []];
  const visited = /* @__PURE__ */ new Set();
  while (pending.length > 0) {
    const current = pending.pop();
    if (current === candidateId) return true;
    if (visited.has(current)) continue;
    visited.add(current);
    pending.push(...groups.get(current)?.childGroupIds ?? []);
  }
  return false;
}
function requireTopologySelection(state, references, kind) {
  if (references.length === 0) throw new Error(`At least one ${kind} reference is required`);
  const keys = references.map((reference) => `${reference.bodyId}:${kind === "face" ? reference.faceId : reference.edgeId}`);
  if (new Set(keys).size !== keys.length) throw new Error(`${kind === "face" ? "Face" : "Edge"} references must be unique`);
  const missing = references.filter((reference) => {
    const body = state.bodies.find((candidate) => candidate.id === reference.bodyId);
    const id = kind === "face" ? reference.faceId : reference.edgeId;
    return !body || !(kind === "face" ? body.faceIds : body.edgeIds).includes(id);
  });
  if (missing.length > 0) throw new Error(`Unknown current ${kind} references: ${missing.map((reference) => reference.bodyId).join(", ")}`);
}
function requireSingleTopologyBody(references, label) {
  if (new Set(references.map((reference) => reference.bodyId)).size !== 1) {
    throw new Error(`${label} must belong to one body`);
  }
}
function assertRefreshIdentity(record, supplied, sessionId, documentToken) {
  if (supplied.sessionId !== sessionId || record.sessionId !== supplied.sessionId) {
    throw new Error("Datum reference belongs to another MCP session");
  }
  if (supplied.documentToken !== documentToken || record.documentToken !== supplied.documentToken) {
    throw new Error("Datum reference belongs to another Plasticity document");
  }
  if (record.id !== supplied.id || record.revision !== supplied.revision) {
    throw new Error(`Stale datum reference identity: ${supplied.id}`);
  }
}
function nearlyParallel(left, right) {
  const leftLength = Math.hypot(...left);
  const rightLength = Math.hypot(...right);
  const cosine = Math.abs(left.reduce((sum, value, index) => sum + value * right[index], 0) / (leftLength * rightLength));
  return cosine > 0.999999;
}
function vectorsNear(left, right, tolerance = 1e-12) {
  return left.every((value, index) => Math.abs(value - right[index]) <= tolerance);
}
async function assertAbsent(path) {
  try {
    await (0, import_promises.stat)(path);
  } catch (error) {
    if (error.code === "ENOENT") return;
    throw error;
  }
  throw new Error(`Refusing to overwrite existing file: ${path}`);
}
function validateBinaryStl(data) {
  if (data.length < 84) throw new Error("Plasticity produced an invalid binary STL file");
  const triangles = data.readUInt32LE(80);
  if (data.length !== 84 + triangles * 50) throw new Error("Plasticity produced a truncated or malformed binary STL file");
  return triangles;
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  NATIVE_VIEWPORT_CAPTURE,
  PlasticityOperations,
  PlasticityRuntime
});
