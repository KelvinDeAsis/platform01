"""Contact sheets for inspecting every saved native angle and light state."""
from pathlib import Path
import json, os, math
from PIL import Image,ImageDraw,ImageFont
ROOT=Path(__file__).resolve().parents[1]/os.environ.get('LRT_QA_EVIDENCE','qa/evidence/interiors')
names=json.loads((ROOT/'results.json').read_text())['scenes']
font=ImageFont.truetype('C:/Windows/Fonts/consola.ttf',16)
for page in range(math.ceil(len(names)/5)):
 image=Image.new('RGB',(1056,1230),'#101b17');d=ImageDraw.Draw(image)
 for row,name in enumerate(names[page*5:page*5+5]):
  for col,tag in enumerate(['near','oblique','corner']):
   picture=Image.open(ROOT/f'{name}-{tag}.png').convert('RGB');picture.thumbnail((352,220));image.paste(picture,(col*352,row*246));d.text((col*352+8,row*246+222),f'{name} / {tag}',font=font,fill='#c9cbb8')
 image.save(ROOT/f'angle-review-{page+1}.png')
image=Image.new('RGB',(1280,1155),'#101b17');d=ImageDraw.Draw(image)
for row,name in enumerate(['staff','control','platform-service','concourse','exit']):
 for col,(light,power)in enumerate([('off','off'),('on','off'),('off','on'),('on','on')]):
  picture=Image.open(ROOT/f'{name}-light-{light}-power-{power}.png').convert('RGB');picture.thumbnail((320,200));image.paste(picture,(col*320,row*231));d.text((col*320+4,row*231+202),f'{name} / torch {light} power {power}',font=font,fill='#c9cbb8')
image.save(ROOT/'lighting-review.png')
