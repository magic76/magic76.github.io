"""Font lookup shared by the legacy and manifest-driven social card renderers."""
from PIL import ImageFont

FONT_CJK = '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
FONT_LATIN = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'

def social_font(size, *, scale=1, en=False):
    return ImageFont.truetype(FONT_LATIN if en else FONT_CJK, size * scale, index=0)
