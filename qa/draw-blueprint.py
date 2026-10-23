"""Export the current 29 x 48m station blueprint including furnished interiors."""
import subprocess, sys, shutil
from pathlib import Path
root=Path(__file__).resolve().parents[1]
subprocess.run(['node',str(root/'qa/export-interior-blueprint.mjs')],cwd=root,check=True)
subprocess.run([sys.executable,str(root/'qa/draw-interior-plan.py'),'--as-built'],cwd=root,check=True)
source=root/'qa/evidence/interior-as-built-layout.png'
shutil.copyfile(source,root/'docs/LRT-map-blueprint.png')
shutil.copyfile(source,root/'artifacts/LRT-map-blueprint.png')
