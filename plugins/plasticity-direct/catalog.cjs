'use strict';
// A field ending in "?" is optional. This is the single source of truth
// for command documentation, preflight checks, schemas and the dispatcher.
const X=[1,0,0], Y=[0,1,0], Z=[0,0,1];
const radial=(a,v)=>v??(Math.abs(unit(a)[0])<0.92?X:Y);
function unit(v){const l=Math.hypot(...v);return v.map(n=>n/l)}
const reg=new Map();
function add(name,spec,description,run){
    const fields={};
    for(const entry of spec.split(' ').filter(Boolean)){
        const [key,type]=entry.split(':');
        fields[key.replace(/\?$/,'')]={type,required:!key.endsWith('?')};
    }
    reg.set(name,{name,spec,fields,description,run});
}
function invalid(message){throw Object.assign(Error(message),{code:'INVALID_COMMAND'})}
const num=n=>typeof n==='number' && Number.isFinite(n) && Math.abs(n)<=1e6;
const positive=n=>num(n) && n>=0.00001;
const point=v=>Array.isArray(v)&&v.length===3&&v.every(num);
const dir=v=>point(v)&&Math.hypot(...v)>1e-10;
const id=v=>Number.isSafeInteger(v)&&v>0;
const ref=v=>id(v)||(typeof v==='string'&&/^\$[A-Za-z][A-Za-z_0-9]{0,39}$/.test(v));
const label=s=>typeof s==='string'&&s.trim().length>0&&s.length<=150&&!/[\x00-\x1f]/.test(s);
const many=(v,test,min=1,max=256)=>Array.isArray(v)&&v.length>=min&&v.length<=max&&v.every(test);
const unique=v=>new Set(v).size===v.length;
const types={
    xyz:point,axis:dir,size:v=>point(v)&&v.every(positive),mm:positive,delta:n=>positive(Math.abs(n))&&num(n),
    n:num,angle:n=>num(n)&&n!==0&&Math.abs(n)<=360,ratio:n=>num(n)&&n>=0&&n<=1,
    count:n=>id(n)&&n<=256, sides:n=>id(n)&&n>=3&&n<=512,zeroPlus:n=>num(n)&&n>=0,
    id,ref,refs:v=>many(v,ref)&&unique(v),points:v=>many(v,point,2,512),
    keys:v=>many(v,label,1,1024)&&unique(v),label,bool:v=>typeof v==='boolean',
    hex:v=>typeof v==='string'&&/^#[a-fA-F0-9]{6}$/.test(v),
    mid:n=>Number.isSafeInteger(n)&&n>=0,
    alias:s=>typeof s==='string'&&/^[A-Za-z][A-Za-z_0-9]{0,39}$/.test(s)
};
const explanation={
    xyz:'[x,y,z] in mm',axis:'nonzero [x,y,z] direction',size:'three positive numbers',mm:'positive mm',
    n:'number',delta:'signed nonzero mm',angle:'nonzero degrees in [-360,360]',ratio:'0..1',zeroPlus:'number >=0',
    id:'positive integer',mid:'material id, 0 to clear',ref:'stable body id or "$alias"',refs:'distinct body references, array',
    points:'array of XYZ points',keys:'array of fresh topology/region id strings',label:'non-empty string, up to 150 characters',
    bool:'boolean',hex:'#RRGGBB',count:'integer 1..256',sides:'integer 3..512'
};
const isObject=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const enumMatch=(type,v)=>typeof v==='string'&&type.split('|').includes(v);
function check(type,v){
    return Object.hasOwn(types,type)?types[type](v):enumMatch(type,v);
}
const edgeSpec='id:ref edges?:keys edgeAxis?:x|y|z|all|lines|circles side?:x+|x-|y+|y-|z+|z- expected?:count';
const faceSpec='id:ref faces?:keys faceSide?:x+|x-|y+|y-|z+|z-';
const plane='normal?:axis xDir?:axis rotation?:n';
const base='axis?:axis radial?:axis name?:label';
const V=(a)=>a??Z;
const R=(s)=>radial(V(s.normal),s.xDir);
const planeArgs=(s,r)=>[r,V(s.normal),R(s),undefined,s.rotation??0];
add('box','min:xyz size:size name?:label','Axis-aligned block from its minimum corner and XYZ lengths.',(o,s,r)=>o.createBox(s.min,s.size,s.name,r));
add('cylinder','base:xyz radius:mm height:mm axis?:axis name?:label','Base centre, default +Z axis.',(o,s,r)=>o.createCylinder(s.base,s.radius,s.height,s.name,r,V(s.axis)));
add('sphere','center:xyz radius:mm name?:label','Sphere.',(o,s,r)=>o.createSphere(s.center,s.radius,s.name,r));
add('cone','base:xyz bottom:mm top:zeroPlus height:mm '+base,'Cone or frustum. top=0 creates a point.',(o,s,r)=>o.createCone(s.base,s.bottom,s.top,s.height,V(s.axis),radial(V(s.axis),s.radial),s.name,r));
add('torus','center:xyz major:mm minor:mm '+base,'Ring with major radius greater than minor radius.',(o,s,r)=>o.createTorus(s.center,s.major,s.minor,V(s.axis),radial(V(s.axis),s.radial),s.name,r));
add('polyline','points:points closed?:bool','Do not duplicate the first point when closed.',(o,s,r)=>o.createPolyline(s.points,s.closed??false,r));
add('spline','points:points closed?:bool','NURBS curve through control points.',(o,s,r)=>o.createNurbsCurve(s.points,s.closed??false,r));
add('circle','center:xyz radius:mm normal?:axis','Circle in a plane normal to +Z by default.',(o,s,r)=>o.createCircle(s.center,s.radius,r,V(s.normal)));
add('rectangle','center:xyz width:mm height:mm '+plane,'Centred closed rectangle. Rotation in degrees.',(o,s,r)=>o.createRectangle(s.center,s.width,s.height,...planeArgs(s,r)));
add('ellipse','center:xyz major:mm minor:mm '+plane,'Provide the two semi-axis lengths.',(o,s,r)=>o.createEllipse(s.center,s.major,s.minor,...planeArgs(s,r)));
add('polygon','center:xyz radius:mm sides:sides radiusMode?:circumradius|inradius '+plane,'Regular polygon. Default circumradius.',(o,s,r)=>o.createRegularPolygon(s.center,s.radius,s.radiusMode??'circumradius',s.sides,...planeArgs(s,r)));
add('arc','start:xyz through:xyz end:xyz','Circular arc through three distinct points.',(o,s,r)=>o.createThreePointArc(s.start,s.through,s.end,r));
add('arc_center','center:xyz radius:mm startAngle:n sweep:angle normal?:axis xDir?:axis','Start and signed sweep in degrees.',(o,s,r)=>o.createCenterArc(s.center,s.radius,s.startAngle,s.sweep,r,V(s.normal),R(s)));
add('helix','start:xyz end:xyz radius:mm turns:count radial?:axis hand?:right|left','Helix around a line. Whole turns.',(o,s,r)=>o.createHelix(s.start,s.end,s.radius,s.turns,radial(s.end.map((n,i)=>n-s.start[i]),s.radial),s.hand??'right',r));
add('text','text:label size:mm origin:xyz name?:label','Text outlines using the built-in font.',(o,s,r)=>o.createText({text:s.text,fontSizeMm:s.size,originMm:s.origin,name:s.name,revision:r}));
add('extrude','id:ref distance:delta','Extrude an unambiguous single planar closed Wire.',(o,s,r)=>o.extrudeProfile(s.id,s.distance,r));
add('extrude_regions','regions:keys distance:delta','Extrude specific sketch region IDs from inspect.',(o,s,r)=>o.extrudeRegions(s.regions,s.distance,r));
add('revolve','id:ref origin:xyz axis:axis angle?:angle','Revolve a profile, default 360 degrees.',(o,s,r)=>o.revolveProfile(s.id,s.origin,s.axis,s.angle??360,r));
add('pipe','ids:refs diameter:mm wall?:zeroPlus','Tube along curves. wall=0 for solid.',(o,s,r)=>o.createPipes(s.ids,s.diameter,s.wall??0,r));
add('loft','ids:refs closed?:bool','Loft ordered profile curves.',(o,s,r)=>o.loftCurves(s.ids,{closed:s.closed??false},r));
add('loft_regions','regions:keys closed?:bool','Loft ordered region contours.',(o,s,r)=>o.loftRegions(s.regions,{closed:s.closed??false},r));
add('sweep','regions:keys spine:ref alignment?:normal|parallel|transport twist?:n scale?:mm','Sweep regions along a Wire with optional twist in degrees.',(o,s,r)=>o.sweepRegions(s.regions,s.spine,{alignment:s.alignment,twistDegrees:s.twist,scale:s.scale},r));
add('offset_curves','ids:refs distance:delta','Signed planar offset.',(o,s,r)=>o.offsetPlanarCurves(s.ids,s.distance,r));
add('join_curves','ids:refs','Join connected wires.',(o,s,r)=>o.joinCurves(s.ids,r));
add('join_sheets','ids:refs','Join sheets with common boundaries.',(o,s,r)=>o.joinSheets(s.ids,r));
add('patch','ids:refs','Surface bounded by closed wires.',(o,s,r)=>o.patchClosedWires(s.ids,r));
add('thicken','ids:refs front:zeroPlus back?:zeroPlus','Thicken sheets.',(o,s,r)=>o.thickenSheets(s.ids,s.front,s.back??0,r));
add('boolean','targets:refs tools:refs mode:union|difference|intersection keep?:bool','Default consumes tools. Alias follows the result if its ID changes.',(o,s,r)=>o.boolean(s.targets,s.tools,s.mode,s.keep??false,r));
add('move','ids:refs by:xyz','Translate by XYZ.',(o,s,r)=>o.move(s.ids,s.by,r));
add('copy','ids:refs by:xyz','Duplicate and translate. Alias binds to one new copy.',(o,s,r)=>o.duplicateBodies(s.ids,s.by,r));
add('rotate','ids:refs pivot:xyz axis:axis degrees:angle','Rotate around a line through pivot.',(o,s,r)=>o.rotate(s.ids,s.pivot,s.axis,s.degrees,r));
add('scale','ids:refs pivot:xyz factors:size','Dimensionless XYZ scale factors.',(o,s,r)=>o.scale(s.ids,s.pivot,s.factors,r));
add('mirror','ids:refs origin:xyz normal:axis keep?:bool','Mirror through a plane. Keeps originals by default.',(o,s,r)=>o.mirror(s.ids,s.origin,s.normal,s.keep??true,r));
add('grid','ids:refs axis:axis count:count spacing:mm axis2?:axis count2?:count spacing2?:mm','Rectangular pattern. Counts include originals.',(o,s,r)=>o.rectangularPattern(s.ids,s.axis,s.count,s.spacing,radial(s.axis,s.axis2),s.count2??1,s.spacing2??s.spacing,r));
add('radial','ids:refs center:xyz axis:axis count:count sweep?:angle','Circular pattern. Full turn by default.',(o,s,r)=>o.radialPattern(s.ids,s.center,s.axis,s.count,s.sweep??360,r));
add('fillet',edgeSpec+' radius:mm','Round edges. Provide edges or a filter. expected enforces the matched count.',(o,s,r)=>o.fillet(s.id,s.edges,s.radius,r));
add('chamfer',edgeSpec+' distance:mm','Bevel edges. Use exact edge keys or filters.',(o,s,r)=>o.chamfer(s.id,s.edges,s.distance,r));
add('extrude_faces',faceSpec+' distance:delta','Create a separate extrusion from faces. To extend the source solid directly use offset_faces.',(o,s,r)=>o.extrudeFaces(s.id,s.faces,s.distance,r));
add('offset_faces',faceSpec+' distance:delta','Offset a face along its normal.',(o,s,r)=>o.offsetFaces(s.id,s.faces,s.distance,r));
add('move_faces',faceSpec+' by:xyz','Move faces by XYZ.',(o,s,r)=>o.moveFaces(s.faces.map(faceId=>({bodyId:s.id,faceId})),s.by,r));
add('extract_faces',faceSpec,'Duplicate faces as sheets.',(o,s,r)=>o.extractFaces(s.faces.map(faceId=>({bodyId:s.id,faceId})),r));
add('hollow_faces',faceSpec+' wall:mm direction?:inward|outward','Shell the body and leave specified openings.',(o,s,r)=>o.hollowFaces(s.id,s.faces,s.wall,s.direction??'inward',r));
add('hollow','ids:refs wall:mm direction?:inward|outward','Create closed shells.',(o,s,r)=>o.hollowSolids(s.ids,s.wall,s.direction??'inward',r));
add('resize_box','id:ref size:size','Change XYZ extents of an axis-aligned rectangular block.',(o,s,r)=>o.setBlockDimensions(s.id,...s.size,r));
add('resize_radius','id:ref face:label radius:mm','Change radius of a supported face.',(o,s,r)=>o.setRadiusDimension({bodyId:s.id,faceId:s.face},s.radius,r));
add('rename','id:ref name:label','Name a body.',(o,s,r)=>o.rename(s.id,s.name,r));
add('color','ids:refs name:label hex:hex roughness?:ratio metalness?:ratio opacity?:ratio','Create and assign a material.',(o,s,r)=>o.setAppearanceMaterial(s.ids,{name:s.name,colorHex:s.hex,roughness:s.roughness??0.43,metalness:s.metalness??0.1,opacity:s.opacity??1},r));
add('material','ids:refs materialId:mid','Assign existing material. 0 clears it.',(o,s,r)=>o.setAppearanceMaterial(s.ids,{materialId:s.materialId},r));
add('group','ids:refs name:label','Group selected bodies by their identifiers.',(o,s,r)=>o.createGroup(s.ids,[],[],[],s.name,r));
add('to_group','ids:refs groupId:mid','Move bodies to an existing group.',(o,s,r)=>o.moveToGroup(s.ids,[],[],[],s.groupId,r));
add('visibility','ids:refs visible:bool','Set body visibility.',(o,s,r)=>o.setNodeVisibility(s.ids,[],[],[],s.visible,r));
add('lock','ids:refs locked:bool','Set body locking.',(o,s,r)=>o.setNodeLocked(s.ids,[],[],[],s.locked,r));
add('select','ids:refs','Replace selection with whole bodies.',(o,s,r)=>o.selectBodies(s.ids,r));
add('select_faces',faceSpec,'Select faces.',(o,s,r)=>o.selectFaces(s.faces.map(faceId=>({bodyId:s.id,faceId})),r));
add('select_edges',edgeSpec,'Select edges.',(o,s,r)=>o.selectEdges(s.edges.map(edgeId=>({bodyId:s.id,edgeId})),r));
add('remove','ids:refs','Delete only the named bodies. Native Undo applies.',(o,s,r)=>o.remove(s.ids,r));


function catalog(names){
    const ops=names?.length?names.map(n=>reg.get(n)??invalid('Unknown operation: '+n)):[...reg.values()];
    return {
        units:'millimetres, degrees, XYZ, +Z up. Default centres and base points are explicit. ? marks an optional field.',
        batch:'Use {"op":"box","min":[0,0,0],"size":[35,20,5],"as":"plate"} then {"op":"fillet","id":"$plate","edgeAxis":"z","expected":4,"radius":2}. Aliases last for the current batch.',
        selectors:'edges accepts keys returned by topology. Alternatively edgeAxis selects straight XYZ edges or all, lines, circles. side limits edges to an outer plane e.g. z+. faceSide selects exactly one outer planar face. Use expected to check edge count.',
        types:explanation,
        count:ops.length,
        operations:ops.map(o=>({op:o.name,fields:o.spec,description:o.description}))
    };
}
function nonparallel(a,b,what){
    if(!dir(a)||!dir(b)||Math.abs(unit(a).reduce((n,v,i)=>n+v*unit(b)[i],0))>0.999999999)invalid(what+' must be non-parallel');
}
function verifyStep(s,aliases){
    if(!isObject(s)||!reg.has(s.op))invalid('Unknown operation '+String(s?.op));
    const {fields}=reg.get(s.op);
    for(const k of Object.keys(s)){
        if(k!=='op'&&k!=='as'&&!Object.hasOwn(fields,k))invalid(s.op+': unexpected field '+k);
    }
    for(const [key,f] of Object.entries(fields)){
        const v=s[key];
        if(v===undefined&&!f.required)continue;
        if(!check(f.type,v))invalid(s.op+'.'+key+' must be '+(explanation[f.type]??f.type));
        for(const x of (f.type==='refs'?v:f.type==='ref'?[v]:[])){
            if(typeof x==='string'&&!aliases.has(x.slice(1)))invalid('Unknown or forward alias '+x);
        }
    }
    if(s.as!==undefined){
        if(!types.alias(s.as)||aliases.has(s.as))invalid('Use a unique ASCII alias starting with a letter, up to 40 characters');
        if(['remove','select','select_edges','select_faces'].includes(s.op))invalid('An alias needs a model result');
        aliases.add(s.as);
    }
    if('edges' in fields&&Boolean(s.edges)===Boolean(s.edgeAxis||s.side))invalid('Use edges or an edge filter');
    if('faces' in fields&&Boolean(s.faces)===Boolean(s.faceSide))invalid('Use faces or faceSide');
    if(s.op==='boolean'&&s.targets.some(i=>s.tools.includes(i)))invalid('Boolean targets and tools overlap');
    if(s.op==='cone'&&s.bottom===s.top)invalid('Equal radii require a cylinder');
    if(s.major!==undefined&&s.major<=s.minor)invalid('major must exceed minor');
    if(s.xDir)nonparallel(s.xDir,V(s.normal),'xDir and normal');
    if(s.radial&&s.op!=='helix')nonparallel(s.radial,V(s.axis),'radial and axis');
    if(s.op==='helix'){
        const d=s.end.map((n,i)=>n-s.start[i]);
        if(!dir(d))invalid('Helix axis is empty');
        if(s.radial)nonparallel(d,s.radial,'helix axis and radial');
    }
    if(s.op==='arc')nonparallel(s.through.map((n,i)=>n-s.start[i]),s.end.map((n,i)=>n-s.start[i]),'Arc vectors');
    if(s.op==='grid'&&(s.count2??1)>1){
        if(!s.spacing2)invalid('Supply spacing2 for the second grid dimension');
        if(s.axis2)nonparallel(s.axis,s.axis2,'Grid axes');
    }
    if(['grid','radial'].includes(s.op)&&(s.count<2||s.count*(s.count2??1)*s.ids.length>1024))invalid('Pattern must have two or more positions, with at most 1024 resulting bodies');
    if(s.op==='pipe'&&s.wall*2>=s.diameter)invalid('Wall is too thick for the pipe');
    if(s.op==='thicken'&&s.front+(s.back??0)<=0)invalid('Zero thickness');
    if(s.op==='loft'&&s.ids.length<2||s.op==='loft_regions'&&s.regions.length<2)invalid('Loft requires at least two profiles');
    if(s.points){
        if(s.closed&&s.points.length<3)invalid('Closed path needs at least three points');
        s.points.forEach((p,i)=>{
            if(i===0&&!s.closed)return;
            const prev=s.points[(i+s.points.length-1)%s.points.length];
            if(p.every((v,k)=>v===prev[k]))invalid('Repeated point in curve. Omit the closing duplicate.');
        });
    }
}
function preflight(steps){
    if(!Array.isArray(steps)||!steps.length||steps.length>64)invalid('Use 1 to 64 steps per request');
    const names=new Set();
    for(let i=0;i<steps.length;i++){
        try{verifyStep(steps[i],names)}
        catch(e){e.details={step:i+1,completed:0};throw e;}
    }
    return {checked:steps.length,aliases:[...names],note:'Syntax and parameter ranges only. No CAD commands executed.'};
}
function atSide(body,element,side){
    const axis='xyz'.indexOf(side[0]);
    const pos=body.boundsMm?.[side[1]==='+'?'max':'min'][axis];
    return Number.isFinite(pos)&&['min','max'].every(end=>Math.abs(element.boundsMm?.[end][axis]-pos)<1e-4);
}
function resolveStep(s,state,aliases) {
    const {fields}=reg.get(s.op);
    const step={...s},bodies=new Map(state.bodies.map(b=>[b.id,b]));
    const one=v=>{
        const i=typeof v==='string'?aliases.get(v.slice(1)):v;
        const body=bodies.get(i);
        if(!body)invalid('Unknown or no longer current body '+v);
        if(body.locked&&!['lock','visibility'].includes(s.op))invalid('Body '+i+' is locked');
        return i;
    };
    for(const [key,f] of Object.entries(fields)){
        if(s[key]===undefined)continue;
        if(f.type==='ref')step[key]=one(s[key]);
        if(f.type==='refs'){
            step[key]=s[key].map(one);
            if(!unique(step[key]))invalid('Duplicate body references in '+key);
        }
    }
    if(s.op==='boolean'&&step.targets.some(i=>step.tools.includes(i)))invalid('Resolved targets and tools overlap');
    const b=bodies.get(step.id);
    if('edges' in fields){
        step.edges=s.edges??b.edges.filter(edge=>{
            if(s.side&&!atSide(b,edge,s.side))return false;
            const k=s.edgeAxis;
            if(!k||k==='all')return true;
            if(k==='circles')return edge.circle;
            if(k==='lines')return edge.line;
            return edge.line&&Math.abs(edge.tangent['xyz'.indexOf(k)])>0.9999999;
        }).map(e=>e.id);
        if(!step.edges.length||step.edges.some(id=>!b.edges.some(e=>id===e.id)))invalid('Unknown or empty edge selection for body '+b.id);
        if(s.expected!==undefined&&s.expected!==step.edges.length)invalid('Matched '+step.edges.length+' edges, expected '+s.expected);
    }
    if('faces' in fields){
        step.faces=s.faces??b.faces.filter(f=>f.planar&&atSide(b,f,s.faceSide)).map(f=>f.id);
        if(!step.faces.length||step.faces.some(id=>!b.faces.some(f=>f.id===id)))invalid('Unknown or empty face selection for body '+b.id);
        if(s.faceSide&&step.faces.length!==1)invalid('Ambiguous side. Choose faces by id.');
    }
    if(s.face&&!b.faces.some(f=>f.id===s.face))invalid('Unknown face');
    if(s.regions?.some(id=>!state.regions.some(r=>r.id===id)))invalid('Sketch regions changed. Inspect the scene.');
    return step;
}
function bodySummary(b){
    const {id,versionId,type,name,visible,locked,materialId,boundsMm,boundsMethod}=b;
    const sizeMm=boundsMm?boundsMm.max.map((n,i)=>Number((n-boundsMm.min[i]).toFixed(7))):null;
    // Imported trimmed surfaces can have padded boxes. Keep authoritative
    // supporting planes separate from the kernel's conservative box.
    const planarSpansMm=[0,1,2].map(axis=>{
        let min=Infinity, max=-Infinity;
        for(const face of b.faces){
            if(!face.planar||Math.abs(face.normal[axis])<1-1e-10)continue;
            const x=face.centerMm[axis];
            min=Math.min(min,x);max=Math.max(max,x);
        }
        return max-min>1e-7?Number((max-min).toFixed(7)):null;
    });
    const notes={};
    if(planarSpansMm.some(x=>x!=null))notes.planarSpansMm=planarSpansMm;
    if(sizeMm&&planarSpansMm.some((x,i)=>x!=null&&Math.abs(sizeMm[i]-x)>1e-5)){
        notes.sizeNote='Box and axis-aligned plane spans differ. Use distance between chosen faces for critical dimensions.';
    }
    return {id,versionId,type,name,visible,locked,materialId,boundsMm,boundsMethod,sizeMm,...notes,faces:b.faces.length,edges:b.edges.length,vertices:b.vertices?.length};
}
function delta(before,after){
    const old=new Map(before.bodies.map(b=>[b.id,b])),next=new Set(after.bodies.map(b=>b.id));
    const change={created:[],changed:[],removed:[...old.keys()].filter(id=>!next.has(id))};
    for(const b of after.bodies){
        if(!old.has(b.id))change.created.push(b.id);
        else if(JSON.stringify(bodySummary(old.get(b.id)))!==JSON.stringify(bodySummary(b)))change.changed.push(b.id);
    }
    return change;
}
function assign(s,change,aliases,state) {
    if(s.op==='boolean'&&s.targets.length===1&&change.removed.includes(s.targets[0])&&change.created.length===1){
        for(const [k,v] of aliases)if(v===s.targets[0])aliases.set(k,change.created[0]);
    }
    if(!s.as)return;
    const single=s.id??(s.targets?.length===1?s.targets[0]:s.ids?.length===1?s.ids[0]:null);
    // Cone and torus are native revolutions with a helper wire. Bind the
    // single solid to the requested alias and leave the profile in history.
    const solids=state.bodies.filter(b=>change.created.includes(b.id)&&b.type==='Solid');
    const i=solids.length===1?solids[0].id:change.created.length===1?change.created[0]:change.created.length===0?
        (single??(change.changed.length===1?change.changed[0]:undefined)):undefined;
    if(!i||!state.bodies.some(b=>b.id===i))invalid('The step ran but its result was not one body. Inspect before continuing.');
    aliases.set(s.as,i);
}
module.exports={catalog,preflight,reg,resolveStep,assign,delta,bodySummary,invalid,isObject,id,many,unique};

