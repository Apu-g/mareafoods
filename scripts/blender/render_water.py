"""Render the baked Marea splash to PNG frames (RGBA: water colour + coverage matte).

Run:
  blender -b build/blender/water_splash.blend --python scripts/blender/render_water.py -- preview
  blender -b build/blender/water_splash.blend --python scripts/blender/render_water.py -- production

Frames go to build/blender/frames*/splash_####.png. encode_water_assets.sh packs
the RGB and matte into a single browser video.
"""
import bpy, sys, os, time

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
MODE = argv[0] if argv else 'preview'
PREVIEW = MODE == 'preview'
OUT = os.path.join(ROOT, 'build', 'blender')
scene = bpy.context.scene

# Preview renders every second frame to check the motion quickly.
if PREVIEW:
    scene.frame_step = 2
    scene.render.resolution_percentage = 50
else:
    scene.frame_step = 1
    scene.render.resolution_percentage = 100
scene.render.filepath = os.path.join(OUT, 'frames' + ('_preview' if PREVIEW else ''), 'splash_')
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'

t0 = time.time()
bpy.ops.render.render(animation=True)
print('[water] rendered %s in %.1fs' % (MODE, time.time() - t0), flush=True)
