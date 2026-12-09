"""Extract dominant colors from the uploaded palette image, mapped to the 7 circular icons."""
from PIL import Image
import numpy as np
from sklearn.cluster import KMeans

img_path = "/home/z/my-project/upload/pasted_image_1795042457346.png"
img = Image.open(img_path).convert("RGB")
arr = np.array(img)
print(f"Image size: {img.size} (W x H), array shape: {arr.shape}")

# The image is 7 circular icons horizontally arranged. Let's sample each icon's center.
H, W, _ = arr.shape
# Each icon spans ~W/7 horizontally. Sample colors from the center of each icon, but
# ignore near-white edges (icon backgrounds vary, so we want the dominant non-white color).
n_icons = 7
icon_w = W / n_icons
print("\n=== Per-icon dominant non-background color ===")
icon_colors = []
for i in range(n_icons):
    x0 = int(i * icon_w + icon_w * 0.15)
    x1 = int((i + 1) * icon_w - icon_w * 0.15)
    y0 = int(H * 0.20)
    y1 = int(H * 0.80)
    sub = arr[y0:y1, x0:x1].reshape(-1, 3)
    # Filter out near-white / near-black to find the dominant brand color of the icon
    sub_no_white = sub[~((sub > 235).all(axis=1) | (sub < 25).all(axis=1))]
    if len(sub_no_white) < 10:
        sub_no_white = sub
    kmeans = KMeans(n_clusters=3, n_init=6, random_state=42).fit(sub_no_white)
    counts = np.bincount(kmeans.labels_)
    # Sort by count, take top cluster
    order = np.argsort(-counts)
    dominant = kmeans.cluster_centers_[order[0]]
    icon_colors.append(dominant)
    hex_color = "#{:02X}{:02X}{:02X}".format(int(dominant[0]), int(dominant[1]), int(dominant[2]))
    print(f"Icon {i+1}: RGB({dominant[0]:.0f}, {dominant[1]:.0f}, {dominant[2]:.0f}) -> {hex_color}")

# Global kmeans on the whole image (ignore pure white background)
print("\n=== Global dominant palette (k=8) ===")
flat = arr.reshape(-1, 3)
flat = flat[~((flat > 240).all(axis=1))]
km = KMeans(k_clusters if False else 8, n_init=8, random_state=42).fit(flat)
# Suppress unused warning
_ = None
labels = np.bincount(km.labels_)
order = np.argsort(-labels)
for rank, idx in enumerate(order[:8]):
    c = km.cluster_centers_[idx]
    hex_color = "#{:02X}{:02X}{:02X}".format(int(c[0]), int(c[1]), int(c[2]))
    print(f"#{rank+1}: {hex_color}  RGB({c[0]:.0f},{c[1]:.0f},{c[2]:.0f})  count={labels[idx]}")
