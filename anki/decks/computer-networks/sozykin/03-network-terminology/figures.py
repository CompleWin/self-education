"""Схемы для карточек по лекции 3 «Терминология сетей»."""

import sys
from pathlib import Path

from matplotlib.patches import FancyBboxPatch

sys.path.insert(0, str(Path(__file__).resolve().parents[4] / "tools"))
from figstyle import C, new, save


def box(ax, x, y, w, h, text, face="#f6f8fc", edge=C.ink, text_color=C.ink,
        fontsize=11, weight="normal", lw=1.6, pad=0.015):
    patch = FancyBboxPatch(
        (x, y), w, h,
        boxstyle=f"round,pad={pad},rounding_size=0.025",
        facecolor=face, edgecolor=edge, linewidth=lw,
    )
    ax.add_patch(patch)
    ax.text(x + w / 2, y + h / 2, text, ha="center", va="center",
            color=text_color, fontsize=fontsize, weight=weight)


def arrow(ax, start, end, color=C.blue, style="-|>", ls="-", lw=2.0):
    ax.annotate(
        "", xy=end, xytext=start,
        arrowprops={"arrowstyle": style, "color": color, "linewidth": lw, "linestyle": ls},
    )


def protocol_vs_interface():
    fig, ax = new(size=(7.6, 4.3))
    ax.set(xlim=(0, 1), ylim=(0, 1))
    ax.set_axis_off()

    # Устройство 1 смещено чуть правее, чтобы подпись "Интерфейс" слева не пересекала блоки
    x1, x2, bw, bh = 0.21, 0.72, 0.21, 0.13
    cx1, cx2 = x1 + bw / 2, x2 + bw / 2
    ax.text(cx1, 0.94, "Устройство 1", ha="center", va="center", fontsize=13, weight="bold")
    ax.text(cx2, 0.94, "Устройство 2", ha="center", va="center", fontsize=13, weight="bold")

    ys = [0.73, 0.49, 0.25]
    labels = ["Уровень 3", "Уровень 2", "Уровень 1"]

    for y, label in zip(ys, labels):
        box(ax, x1, y, bw, bh, label, face="#f7f9fc", edge="#555555")
        box(ax, x2, y, bw, bh, label, face="#f7f9fc", edge="#555555")

    # Виртуальное взаимодействие (протоколы)
    mid_x = (x1 + bw + x2) / 2
    for y, n in zip(ys[:2], [3, 2]):
        cy = y + bh / 2
        arrow(ax, (x1 + bw + 0.025, cy), (x2 - 0.025, cy), color=C.orange, style="<->", ls="--", lw=2.0)
        ax.text(mid_x, cy + 0.048, f"Протокол уровня {n}", ha="center", va="center",
                fontsize=10.2, color=C.orange, weight="bold")
    ax.text(mid_x, 0.70, "(виртуальное\nвзаимодействие)", ha="center", va="center",
            fontsize=9.2, color="#7a7a7a")

    # Интерфейсы внутри устройства 1 и 2
    for cx in (cx1, cx2):
        arrow(ax, (cx, 0.715), (cx, 0.635), color=C.blue, style="<->", lw=2.0)
        arrow(ax, (cx, 0.475), (cx, 0.395), color=C.blue, style="<->", lw=2.0)

    ax.text(0.085, 0.56, "Интерфейс\n(реальное\nвнутри)", ha="center", va="center",
            fontsize=9.8, color=C.blue, weight="bold")
    ax.annotate("", xy=(cx1 - 0.02, 0.675), xytext=(0.155, 0.61),
                arrowprops={"arrowstyle": "-|>", "color": C.blue, "lw": 1.3})
    ax.annotate("", xy=(cx1 - 0.02, 0.435), xytext=(0.155, 0.51),
                arrowprops={"arrowstyle": "-|>", "color": C.blue, "lw": 1.3})

    # Среда передачи данных (реальное соединение)
    box(ax, 0.21, 0.03, 0.72, 0.10, "Среда передачи данных (реальное соединение)",
        face="#edf7ee", edge=C.green, text_color=C.green, fontsize=10.5, weight="bold")
    arrow(ax, (cx1, 0.235), (cx1, 0.145), color=C.green, style="<->", lw=2.2)
    arrow(ax, (cx2, 0.235), (cx2, 0.145), color=C.green, style="<->", lw=2.2)

    save(fig, "protocol-vs-interface")


def isolation_modes():
    fig, (ax1, ax2) = new(ncols=2, size=(8.4, 3.8))
    for ax in (ax1, ax2):
        ax.set(xlim=(0, 1), ylim=(0, 1))
        ax.set_axis_off()

    # Левая панель: внутри устройства
    ax1.text(0.50, 0.93, "Внутри устройства", ha="center", va="center", fontsize=13, weight="bold")
    box(ax1, 0.07, 0.69, 0.86, 0.14, "Программа / верхний уровень", face="#f7f9fc", edge="#555555", fontsize=10.5)
    box(ax1, 0.07, 0.44, 0.86, 0.13, "Интерфейс (постоянен)", face="#e8f1fb", edge=C.blue,
        text_color=C.blue, fontsize=11, weight="bold")
    arrow(ax1, (0.50, 0.675), (0.50, 0.585), color=C.blue, style="<->", lw=2.0)

    box(ax1, 0.07, 0.15, 0.36, 0.15, "Старый\nпротокол", face="#f5f5f5", edge=C.gray,
        text_color="#666666", fontsize=10)
    box(ax1, 0.57, 0.15, 0.36, 0.15, "Новый\nпротокол", face="#edf7ee", edge=C.green,
        text_color=C.green, fontsize=10, weight="bold")
    arrow(ax1, (0.455, 0.225), (0.545, 0.225), color=C.green, style="-|>", lw=2.2)
    arrow(ax1, (0.55, 0.425), (0.74, 0.315), color=C.green, style="<->", lw=1.8)
    ax1.text(0.50, 0.04, "Протокол меняется, программу не переписывают",
             ha="center", va="center", fontsize=9.5, color="#555555")

    # Правая панель: между устройствами
    ax2.text(0.50, 0.93, "Между устройствами", ha="center", va="center", fontsize=13, weight="bold")
    box(ax2, 0.04, 0.69, 0.36, 0.14, "Windows", face="#f7f9fc", edge="#555555", fontsize=11, weight="bold")
    box(ax2, 0.60, 0.69, 0.36, 0.14, "Linux", face="#f7f9fc", edge="#555555", fontsize=11, weight="bold")

    box(ax2, 0.04, 0.44, 0.36, 0.13, "Интерфейс A", face="#fff3e6", edge=C.orange,
        text_color=C.orange, fontsize=10.2, weight="bold")
    box(ax2, 0.60, 0.44, 0.36, 0.13, "Интерфейс B", face="#f3eaf8", edge=C.purple,
        text_color=C.purple, fontsize=10.2, weight="bold")
    arrow(ax2, (0.22, 0.675), (0.22, 0.585), color=C.orange, style="<->", lw=1.8)
    arrow(ax2, (0.78, 0.675), (0.78, 0.585), color=C.purple, style="<->", lw=1.8)

    box(ax2, 0.04, 0.15, 0.36, 0.15, "Протокол N", face="#e8f1fb", edge=C.blue,
        text_color=C.blue, fontsize=10.2, weight="bold")
    box(ax2, 0.60, 0.15, 0.36, 0.15, "Протокол N", face="#e8f1fb", edge=C.blue,
        text_color=C.blue, fontsize=10.2, weight="bold")
    arrow(ax2, (0.22, 0.425), (0.22, 0.315), color="#555555", style="<->", lw=1.6)
    arrow(ax2, (0.78, 0.425), (0.78, 0.315), color="#555555", style="<->", lw=1.6)
    arrow(ax2, (0.42, 0.225), (0.58, 0.225), color=C.blue, style="<->", ls="--", lw=2.2)
    ax2.text(0.50, 0.04, "Интерфейсы разные, но протокол общий",
             ha="center", va="center", fontsize=9.5, color="#555555")

    save(fig, "isolation-modes")


def draw_segments(ax, cx, y, h, segments):
    """Рисует составной блок сообщения по центру cx."""
    total_w = sum(s[0] for s in segments)
    x = cx - total_w / 2
    for w, label, face, edge, tc in segments:
        patch = FancyBboxPatch(
            (x, y), w, h,
            boxstyle="round,pad=0.0,rounding_size=0.012",
            facecolor=face, edgecolor=edge, linewidth=1.5,
        )
        ax.add_patch(patch)
        ax.text(x + w / 2, y + h / 2, label, ha="center", va="center",
                color=tc, fontsize=10, weight="bold")
        x += w


def encapsulation_flow():
    fig, ax = new(size=(7.6, 4.3))
    ax.set(xlim=(0, 1), ylim=(0, 1))
    ax.set_axis_off()

    ax.text(0.24, 0.94, "Отправитель (вниз)", ha="center", va="center", fontsize=12.5, weight="bold")
    ax.text(0.76, 0.94, "Получатель (вверх)", ha="center", va="center", fontsize=12.5, weight="bold")

    # Метки уровней по центру
    for y, name in [(0.79, "Приложение"), (0.55, "Уровень 2"), (0.31, "Уровень 1")]:
        ax.text(0.50, y + 0.055, name, ha="center", va="center", fontsize=10, color="#666666")

    seg_app = [(0.15, "Данные", "#f5f5f5", "#555555", C.ink)]
    seg_l2 = [
        (0.075, "H2", "#e8f1fb", C.blue, C.blue),
        (0.15, "Данные", "#f5f5f5", "#555555", C.ink),
    ]
    seg_l1 = [
        (0.075, "H1", "#fff3e6", C.orange, C.orange),
        (0.075, "H2", "#e8f1fb", C.blue, C.blue),
        (0.15, "Данные", "#f5f5f5", "#555555", C.ink),
        (0.075, "T1", "#edf7ee", C.green, C.green),
    ]

    # Отправитель
    draw_segments(ax, 0.24, 0.79, 0.10, seg_app)
    arrow(ax, (0.24, 0.78), (0.24, 0.67), color=C.blue, lw=2.0)
    ax.text(0.12, 0.725, "+ H2", ha="center", va="center", fontsize=9.5, color=C.blue, weight="bold")
    draw_segments(ax, 0.24, 0.55, 0.10, seg_l2)
    arrow(ax, (0.24, 0.54), (0.24, 0.43), color=C.orange, lw=2.0)
    ax.text(0.09, 0.485, "+ H1, T1", ha="center", va="center", fontsize=9.5, color=C.orange, weight="bold")
    draw_segments(ax, 0.24, 0.31, 0.10, seg_l1)

    # Получатель
    draw_segments(ax, 0.76, 0.31, 0.10, seg_l1)
    arrow(ax, (0.76, 0.42), (0.76, 0.54), color=C.orange, lw=2.0)
    ax.text(0.91, 0.485, "− H1, T1", ha="center", va="center", fontsize=9.5, color=C.red, weight="bold")
    draw_segments(ax, 0.76, 0.55, 0.10, seg_l2)
    arrow(ax, (0.76, 0.66), (0.76, 0.78), color=C.blue, lw=2.0)
    ax.text(0.89, 0.725, "− H2", ha="center", va="center", fontsize=9.5, color=C.red, weight="bold")
    draw_segments(ax, 0.76, 0.79, 0.10, seg_app)

    # Среда передачи
    patch = FancyBboxPatch(
        (0.18, 0.03), 0.64, 0.13,
        boxstyle="round,pad=0.015,rounding_size=0.025",
        facecolor="#f7f9fc", edgecolor="#555555", linewidth=1.6,
    )
    ax.add_patch(patch)
    ax.text(0.50, 0.118, "Среда передачи данных", ha="center", va="center",
            color=C.ink, fontsize=11, weight="bold")
    arrow(ax, (0.24, 0.30), (0.24, 0.18), color="#555555", lw=2.0)
    arrow(ax, (0.76, 0.18), (0.76, 0.30), color="#555555", lw=2.0)
    arrow(ax, (0.28, 0.062), (0.72, 0.062), color=C.blue, lw=2.0)

    save(fig, "encapsulation-flow")


def encapsulation_payload_q():
    fig, ax = new(size=(6.4, 3.0))
    ax.set(xlim=(0, 1), ylim=(0, 1))
    ax.set_axis_off()

    ax.text(0.14, 0.76, "Уровень 2", ha="center", va="center", fontsize=12, weight="bold")
    draw_segments(ax, 0.54, 0.68, 0.16, [
        (0.14, "H2", "#e8f1fb", C.blue, C.blue),
        (0.32, "Данные", "#f5f5f5", "#555555", C.ink),
    ])

    arrow(ax, (0.54, 0.65), (0.54, 0.44), color=C.blue, lw=2.2)

    ax.text(0.14, 0.28, "Уровень 1", ha="center", va="center", fontsize=12, weight="bold")
    box(ax, 0.28, 0.18, 0.52, 0.20, "Как уровень 1 воспринимает H2?",
        face="#fff8e8", edge=C.orange, text_color=C.orange, fontsize=11.5, weight="bold")

    save(fig, "encapsulation-payload-q")


def encapsulation_payload_a():
    fig, ax = new(size=(6.4, 3.3))
    ax.set(xlim=(0, 1), ylim=(0, 1))
    ax.set_axis_off()

    ax.text(0.13, 0.80, "Уровень 2", ha="center", va="center", fontsize=12, weight="bold")
    draw_segments(ax, 0.55, 0.72, 0.15, [
        (0.13, "H2", "#e8f1fb", C.blue, C.blue),
        (0.28, "Данные", "#f5f5f5", "#555555", C.ink),
    ])

    arrow(ax, (0.55, 0.69), (0.55, 0.51), color=C.blue, lw=2.2)

    ax.text(0.13, 0.40, "Уровень 1", ha="center", va="center", fontsize=12, weight="bold")
    draw_segments(ax, 0.55, 0.32, 0.15, [
        (0.12, "H1", "#fff3e6", C.orange, C.orange),
        (0.13, "H2", "#e8f1fb", C.blue, C.blue),
        (0.28, "Данные", "#f5f5f5", "#555555", C.ink),
        (0.12, "T1", "#edf7ee", C.green, C.green),
    ])

    # Скобка под H2 + Данные
    x_left = 0.55 - 0.65 / 2 + 0.12
    x_right = x_left + 0.13 + 0.28
    y_br = 0.25
    ax.plot([x_left + 0.005, x_left + 0.005, x_right - 0.005, x_right - 0.005],
            [y_br + 0.04, y_br, y_br, y_br + 0.04], color=C.blue, lw=2.2)
    ax.text((x_left + x_right) / 2, 0.13, "Данные для уровня 1\n(H2 внутри не разбирается)",
            ha="center", va="center", fontsize=10.5, color=C.blue, weight="bold")

    save(fig, "encapsulation-payload-a")


if __name__ == "__main__":
    protocol_vs_interface()
    isolation_modes()
    encapsulation_flow()
    encapsulation_payload_q()
    encapsulation_payload_a()
