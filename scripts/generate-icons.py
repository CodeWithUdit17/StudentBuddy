import os
import struct
import zlib

def make_png(width, height, color_bg, color_fg):
    # Generates a PNG with a rounded graduation cap / book aesthetic
    raw_data = bytearray()
    
    cx, cy = width / 2.0, height / 2.0
    r_outer = min(width, height) * 0.45
    r_inner = min(width, height) * 0.25
    
    for y in range(height):
        raw_data.append(0) # Filter type 0 (None)
        for x in range(width):
            dx = x - cx
            dy = y - cy
            dist_sq = dx*dx + dy*dy
            
            # Check if point is inside a cap/shield circle or icon shape
            if dist_sq <= r_outer * r_outer:
                # Inner cap diamond / book icon
                # Diamond check: |dx| + |dy| <= r_inner
                if abs(dx) + abs(dy) <= r_inner * 1.2 or (abs(dx) <= r_inner * 0.8 and abs(dy + r_inner * 0.2) <= r_inner * 0.4):
                    r, g, b, a = color_fg
                else:
                    r, g, b, a = color_bg
            else:
                r, g, b, a = (0, 0, 0, 0)
            
            raw_data.extend([r, g, b, a])

    def chunk(tag, data):
        return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data) & 0xffffffff)

    ihdr = struct.pack('>IIBBBBB', width, height, 8, 6, 0, 0, 0)
    idat = zlib.compress(raw_data, level=9)
    
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', ihdr) + chunk(b'IDAT', idat) + chunk(b'IEND', b'')

def main():
    icons_dir = os.path.join(os.path.dirname(__file__), '..', 'icons')
    os.makedirs(icons_dir, exist_ok=True)
    
    # Theme colors: Deep Blue/Indigo bg (#4F46E5), Glowing Cyan fg (#38BDF8)
    bg = (79, 70, 229, 255)
    fg = (56, 189, 248, 255)
    
    for size in [16, 48, 128]:
        png_bytes = make_png(size, size, bg, fg)
        path = os.path.join(icons_dir, f'icon-{size}.png')
        with open(path, 'wb') as f:
            f.write(png_bytes)
        print(f"Generated {path} ({size}x{size})")

if __name__ == '__main__':
    main()
