"""Bake original drawings into the offline browser bundle, including file:// exports."""
import json,base64
from pathlib import Path

folder=Path(__file__).parent/'public'
original=(folder/'plate.svg').read_text().replace('viewBox="0 0 540 360"','width="1620" height="1080" viewBox="0 0 540 360"')
shades='''<g transform="rotate(-8 240 118)" fill="#15202a">
<path d="M161 92h159l-6 12c-2 28-10 40-32 40-21 0-31-12-34-33h-14q-4 34-31 34-28 0-32-39Z"/>
<path d="m198 104-13 14m28-14-21 24m90-24-13 15m29-15-22 23" fill="none" stroke="#d8f0df" stroke-width="5"/>
</g>'''
hat='''<path d="M151 75q-41 0-31-13 4-6 44-13l11-39q56-13 110 2l29 30q39 1 42 13-7 14-89 20t-116 0" fill="#dfac58"/>
<path d="M166 43q37 6 136-9l10 10q-61 16-152 13z"/>
<path d="M156 62q64 6 162-10" fill="none" stroke-width="2"/>'''
stache='''<path d="M211 180q8-18 33-7 15-18 36-8t24-15q19 36-29 40-18 0-28-8-16 17-35 19t-21-24q11 14 20 3"/>
<g fill="none" stroke="#e6ddcb" stroke-width="2"><path d="M200 191q15 8 36-10m21-3q32 7 43-7"/></g>
<circle cx="273" cy="115" r="34" fill="none" stroke-width="3"/><path d="M307 115q35 22 15 60t20 55" fill="none" stroke-width="2"/>'''
def costume(extra,color):
    v=original.replace('<path d="M363 28',extra+'<path d="M363 28').replace('#e85330',color)
    return 'data:image/svg+xml;base64,'+base64.b64encode(v.encode()).decode()
(folder/'ink.js').write_text('const PLATES = '+json.dumps([costume('','#e85330'),costume(shades,'#6e9caf'),costume(hat+stache,'#dca458')])+';\n')
