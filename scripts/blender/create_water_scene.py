"""Create the Marea water-splash scene and bake the Mantaflow liquid simulation.

Run:
  blender -b --factory-startup --python scripts/blender/create_water_scene.py -- preview
  blender -b --factory-startup --python scripts/blender/create_water_scene.py -- production

The scene is a wide, shallow aquarium in front of an orthographic camera.
An inflow emitter just outside the left edge pushes seawater to the right.
The domain covers the full camera frame, so the liquid fills the view.
The result is saved as build/blender/water_splash.blend and cached next to it.
"""
import bpy, sys, os, time, math

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
MODE = argv[0] if argv else 'preview'
OUT = os.path.join(ROOT, 'build', 'blender')
os.makedirs(OUT, exist_ok=True)

PREVIEW = MODE == 'preview'
FRAMES = 34 if PREVIEW else 72
FPS = 24
RES = 52 if PREVIEW else 176
WIDTH, HEIGHT = 18.4, 10.35
INFLOW_SPEED = 15.0

def log(*a):
    print('[water]', *a, flush=True)

t0 = time.time()
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = FPS
scene.frame_start = 1
scene.frame_end = FRAMES
scene.render.engine = 'BLENDER_EEVEE'
scene.render.film_transparent = True
scene.render.resolution_x = 1280
scene.render.resolution_y = 720
scene.render.resolution_percentage = 50 if PREVIEW else 100
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.image_settings.color_depth = '8'
scene.render.use_file_extension = True
scene.render.filepath = os.path.join(OUT, 'frames', 'splash_')

# World: deep ocean turquoise.
world = bpy.data.worlds.new('Sea')
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get('Background')
if bg:
    bg.inputs[0].default_value = (0.012, 0.09, 0.13, 1.0)
    bg.inputs[1].default_value = 0.7

# ---------- Water material ----------
mat = bpy.data.materials.new('MareaSeawater')
mat.use_nodes = True
nt = mat.node_tree
bsdf = nt.nodes.get('Principled BSDF')
def set_input(name, value):
    if name in bsdf.inputs:
        bsdf.inputs[name].default_value = value
set_input('Base Color', (0.10, 0.62, 0.74, 1.0))
set_input('Roughness', 0.035)
set_input('IOR', 1.333)
set_input('Transmission Weight', 0.92)
set_input('Specular IOR Level', 0.6)
set_input('Coat Weight', 0.35)
set_input('Coat Roughness', 0.02)
set_input('Metallic', 0.0)
for attr in ('use_raytrace_refraction', 'use_screen_refraction', 'use_transparent_shadow'):
    if hasattr(mat, attr):
        try:
            setattr(mat, attr, True)
        except Exception:
            pass
if hasattr(mat, 'blend_method'):
    mat.blend_method = 'BLEND'

# ---------- Domain ----------
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0))
dom = bpy.context.object
dom.name = 'Domain'
dom.scale = (WIDTH, 1.7, HEIGHT)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
dom.data.materials.append(mat)
mod = dom.modifiers.new('Fluid', 'FLUID')
mod.fluid_type = 'DOMAIN'
ds = mod.domain_settings
ds.domain_type = 'LIQUID'
ds.resolution_max = RES
ds.use_adaptive_timesteps = True
if hasattr(ds, 'timesteps_min'):
    ds.timesteps_min = 1
if hasattr(ds, 'timesteps_max'):
    ds.timesteps_max = 4
ds.vorticity = 0.22
ds.surface_tension = 0.18
ds.use_flip_particles = False
for flag, count in (('use_foam_particles', True), ('use_spray_particles', True), ('use_bubble_particles', True)):
    if hasattr(ds, flag):
        try:
            setattr(ds, flag, count)
        except Exception:
            pass
for attr, value in (('particle_number', 2), ('particle_scale', 1.4), ('particle_radius', 0.08), ('particle_band_width', 0.6)):
    if hasattr(ds, attr):
        try:
            setattr(ds, attr, value)
        except Exception:
            pass
if hasattr(ds, 'use_whitewater'):
    ds.use_whitewater = True
if hasattr(ds, 'use_mesh'):
    ds.use_mesh = True
if hasattr(ds, 'mesh_scale'):
    ds.mesh_scale = 2
if hasattr(ds, 'mesh_smoothen_pos'):
    ds.mesh_smoothen_pos = 2
if hasattr(ds, 'mesh_smoothen_neg'):
    ds.mesh_smoothen_neg = 2
ds.cache_directory = os.path.join(OUT, 'cache_' + ('preview' if PREVIEW else 'production'))
ds.cache_type = 'ALL'
ds.cache_frame_start = scene.frame_start
ds.cache_frame_end = scene.frame_end
ds.cache_resumable = False

# ---------- Inflow emitter, left of the camera frame ----------
bpy.ops.mesh.primitive_cube_add(size=1, location=(-WIDTH / 2 + 0.65, 0, 0))
flow = bpy.context.object
flow.name = 'Inflow'
flow.scale = (0.9, 1.5, HEIGHT - 0.4)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
fmod = flow.modifiers.new('Fluid', 'FLUID')
fmod.fluid_type = 'FLOW'
fs = fmod.flow_settings
fs.flow_type = 'LIQUID'
fs.flow_behavior = 'INFLOW'
fs.flow_source = 'MESH'
# Liquid inflow inherits the emitter's own velocity. Move the emitter across the
# tank so the jet enters fast from the left, then leaves the frame.
fs.use_initial_velocity = False
fs.velocity_random = 0.15
fs.velocity_normal = 1.0
fs.subframes = 1
bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'
flow.location.x = -WIDTH / 2 + 0.65
flow.keyframe_insert('location', frame=1)
flow.location.x = WIDTH / 2 + 0.8
flow.keyframe_insert('location', frame=FRAMES - 4)

# ---------- Camera ----------
cam_data = bpy.data.cameras.new('SplashCam')
cam_data.type = 'ORTHO'
cam_data.ortho_scale = WIDTH
cam = bpy.data.objects.new('SplashCam', cam_data)
scene.collection.objects.link(cam)
cam.location = (0, -14, 0)
cam.rotation_euler = (math.radians(90), 0, 0)
scene.camera = cam

# ---------- Lights ----------
def area(name, loc, energy, size, color):
    data = bpy.data.lights.new(name, 'AREA')
    data.energy = energy
    data.shape = 'RECTANGLE'
    data.size = size[0]
    data.size_y = size[1]
    data.color = color
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = (math.radians(90), 0, 0)
    return obj

area('KeyTurquoise', (-3.5, -5.0, 6.5), 2600, (10, 6), (0.62, 0.92, 1.0))
area('RimGold', (7.0, -4.0, -4.0), 1700, (8, 5), (1.0, 0.82, 0.55))
area('FillBlue', (2.0, 6.0, 3.0), 1800, (9, 6), (0.25, 0.62, 1.0))

if hasattr(scene, 'eevee') and hasattr(scene.eevee, 'use_raytracing'):
    try:
        scene.eevee.use_raytracing = True
    except Exception:
        pass

# The domain mesh is replaced by the fluid surface at render time. Only the
# emitter helper is hidden.
flow.hide_render = True
bpy.context.view_layer.objects.active = dom
dom.select_set(True)

blend = os.path.join(OUT, 'water_splash.blend')
bpy.ops.wm.save_as_mainfile(filepath=blend)
log('scene saved', blend, 'res', RES, 'frames', FRAMES)

if '--nobake' not in argv:
    bpy.ops.fluid.bake_all()
    log('baked in %.1fs' % (time.time() - t0), 'data', ds.has_cache_baked_data, 'mesh', ds.has_cache_baked_mesh, 'particles', ds.has_cache_baked_particles)
    bpy.ops.wm.save_mainfile()
log('done in %.1fs' % (time.time() - t0))
