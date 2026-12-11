"""Схемы для карточек по лекции «Терминология сетей». Все нарисованы здесь."""

import sys
from pathlib import Path

from matplotlib.patches import Rectangle

sys.path.insert(0, str(Path(__file__).resolve().parents[4] / "tools"))
from figstyle import C, new, save


def arrow(ax, start, end, color, style="-|>", ls="-"):
    ax.annotate(
        "", xy=end, xytext=start,
        arrowprops={"arrowstyle": style, "color": color, "linewidth": 2.2, "linestyle": ls},
    )


def box(ax, x, y, w, h, text, color=C.ink, fill="white", size=12):
    ax.add_patch(Rectangle((x, y), w, h, facecolor=fill, edgecolor=color, linewidth=1.8))
    ax.text(x + w / 2, y + h / 2, text, ha="center", va="center", color=color, fontsize=size)


def interface_vs_protocol():
    fig, ax = new(size=(7.2, 4.4))
    ax.set(xlim=(0, 1), ylim=(0, 1))
    ax.set_axis_off()

    ys = [0.70, 0.48, 0.26]
    names = ["Уровень 3", "Уровень 2", "Уровень 1"]
    w, h = 0.22, 0.12
    for x0, title in ((0.06, "Устройство 1"), (0.72, "Устройство 2")):
        ax.text(x0 + w / 2, 0.92, title, ha="center", weight="bold")
        for y, name in zip(ys, names):
            box(ax, x0, y, w, h, name)
        for top, bottom in zip(ys, ys[1:]):
            arrow(ax, (x0 + w / 2, top), (x0 + w / 2, bottom + h), C.blue, style="<|-|>")

    for y, name in zip(ys, names):
        arrow(ax, (0.29, y + h / 2), (0.71, y + h / 2), C.gray, style="<|-|>", ls="--")
    ax.text(0.5, ys[0] + h / 2 + 0.035, "протоколы", ha="center", color=C.gray)

    ax.plot([0.17, 0.17, 0.83, 0.83], [0.26, 0.10, 0.10, 0.26], color=C.ink, linewidth=3)
    ax.text(0.5, 0.03, "среда передачи данных", ha="center")
    ax.text(0.02, 0.43, "интерфейсы", color=C.blue, rotation=90, ha="center", va="center")
    save(fig, "interface-vs-protocol")


def encapsulation():
    fig, ax = new(size=(7.6, 4.6))
    ax.set(xlim=(0, 1), ylim=(0, 1))
    ax.set_axis_off()

    ax.text(0.22, 0.95, "Устройство 1", ha="center", weight="bold")
    ax.text(0.78, 0.95, "Устройство 2", ha="center", weight="bold")
    rows = [(0.76, "Приложение"), (0.52, "Уровень 2"), (0.28, "Уровень 1")]
    for y, name in rows:
        ax.text(0.5, y + 0.05, name, ha="center", color=C.gray)

    def message(x, y, parts):
        cur = x
        for label, width, color in parts:
            box(ax, cur, y, width, 0.10, label, color=color, size=11)
            cur += width

    data = ("данные", 0.12, C.ink)
    h2 = ("З2", 0.05, C.blue)
    h1 = ("З1", 0.05, C.green)
    t1 = ("К1", 0.05, C.green)
    for x in (0.16, 0.72):
        message(x, 0.76, [data])
    message(0.11, 0.52, [h2, data])
    message(0.67, 0.52, [h2, data])
    message(0.06, 0.28, [h1, h2, data, t1])
    message(0.62, 0.28, [h1, h2, data, t1])

    for y_from, y_to in ((0.76, 0.62), (0.52, 0.38)):
        arrow(ax, (0.22, y_from), (0.22, y_to), C.ink)
        arrow(ax, (0.78, y_to), (0.78, y_from), C.ink)
    ax.plot([0.22, 0.22, 0.78, 0.78], [0.28, 0.12, 0.12, 0.28], color=C.ink, linewidth=3)
    ax.text(0.5, 0.04, "среда передачи данных", ha="center")
    ax.text(0.02, 0.69, "добавляет\nзаголовки", ha="left", va="center", color=C.gray, fontsize=10)
    ax.text(0.98, 0.69, "снимает\nзаголовки", ha="right", va="center", color=C.gray, fontsize=10)
    ax.text(0.5, 0.19, "З: заголовок, К: концевик", ha="center", color=C.gray, fontsize=10)
    save(fig, "encapsulation")


if __name__ == "__main__":
    interface_vs_protocol()
    encapsulation()
