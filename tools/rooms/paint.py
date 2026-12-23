"""Paints a detailed background from words, or over a rough room picture. python paint.py jobs.json
Each job: {out, prompt, seed, size:[w,h]} and optionally {init, strength}. Model: Z-Image-Turbo (Apache 2.0, commercial use allowed) in /tmp/sd/z.
Runs on a 4-core cloud machine with 15 GB: the words are read first, then that half of the model is dropped to make room for the painter."""
import sys, os, glob, json, time, torch
from PIL import Image
from diffusers import ZImagePipeline, ZImageImg2ImgPipeline, ZImageTransformer2DModel
Z = '/tmp/sd/z'; dt = torch.bfloat16; torch.set_num_threads(4); jobs = json.load(open(sys.argv[1])); torch.set_grad_enabled(False)
if len(sys.argv) < 3: # first half, in its own process so its memory is really given back
    p = ZImagePipeline.from_pretrained(Z, transformer=None, vae=None, torch_dtype=dt)
    torch.save({w: p.encode_prompt(w, do_classifier_free_guidance=False)[0] for w in {j['prompt'] for j in jobs}}, '/tmp/sd/words.pt')
    os.execv(sys.executable, [sys.executable, *sys.argv, 'paint'])
words = torch.load('/tmp/sd/words.pt')
# z/t16 is the painter saved in half precision; assigning the mapped file directly keeps it out of ordinary memory
from accelerate import init_empty_weights
from safetensors.torch import load_file
with init_empty_weights(): tr = ZImageTransformer2DModel.from_config(json.load(open(Z+'/t16/config.json')))
sd = {}
for f in sorted(glob.glob(Z+'/t16/*.safetensors')): sd.update(load_file(f))
tr.load_state_dict(sd, assign=True); del sd; tr.eval()
p = ZImagePipeline.from_pretrained(Z, transformer=tr, text_encoder=None, tokenizer=None, torch_dtype=dt); p.vae.enable_tiling(); p.set_progress_bar_config(disable=True); i2i = ZImageImg2ImgPipeline(**p.components); i2i.set_progress_bar_config(disable=True)
print('painter ready', flush=True)
for j in jobs:
    t = time.time(); w, h = j.get('size', [1152, 928]); kw = dict(prompt=None, prompt_embeds=words[j['prompt']], guidance_scale=0.0, height=h, width=w, num_inference_steps=j.get('steps', 9), generator=torch.Generator().manual_seed(j.get('seed', 1)))
    if j.get('init'): r = i2i(image=Image.open(j['init']).convert('RGB').resize((w, h), Image.LANCZOS), strength=j['strength'], **kw)
    else: r = p(**kw)
    r.images[0].save(j['out']); print(j['out'], round(time.time()-t), 's', flush=True)
