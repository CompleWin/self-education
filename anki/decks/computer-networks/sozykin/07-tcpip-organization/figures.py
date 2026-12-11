"""Схемы для карточек по лекции 7 «Организация сетей TCP/IP»."""

import sys
from pathlib import Path

from matplotlib.patches import Ellipse, FancyBboxPatch

sys.path.insert(0, str(Path(__file__).resolve().parents[4] / "tools"))
from figstyle import C, new, save


def box(ax, x, y, w, h, text, face="#f6f8fc", edge=C.ink, text_color=C.ink,
        fontsize=10.5, weight="normal", lw=1.6, pad=0.012, rounding=0.022, ls="-", zorder=2):
    patch = FancyBboxPatch(
        (x, y), w, h,
        boxstyle=f"round,pad={pad},rounding_size={rounding}",
        facecolor=face, edgecolor=edge, linewidth=lw, linestyle=ls, zorder=zorder,
    )
    ax.add_patch(patch)
    if text:
        ax.text(x + w / 2, y + h / 2, text, ha="center", va="center",
                color=text_color, fontsize=fontsize, weight=weight, zorder=zorder + 1)


def arrow(ax, start, end, color=C.blue, style="-|>", ls="-", lw=2.0, zorder=3):
    ax.annotate(
        "", xy=end, xytext=start,
        arrowprops={"arrowstyle": style, "color": color, "linewidth": lw, "linestyle": ls},
        zorder=zorder,
    )


def lan_and_router():
    fig, ax = new(size=(8.2, 4.7))
    ax.set(xlim=(0, 1), ylim=(0, 1))
    ax.set_axis_off()

    # Разделительная линия между уровнем интернет и уровнем сетевых интерфейсов
    ax.plot([0.02, 0.98], [0.64, 0.64], color="#d0d4dc", lw=1.3, ls="--")
    ax.text(0.085, 0.82, "Уровень\nинтернет", ha="center", va="center",
            fontsize=10.5, color=C.blue, weight="bold")
    ax.text(0.085, 0.34, "Уровень\nсетевых\nинтерфейсов", ha="center", va="center",
            fontsize=10.5, color="#555555", weight="bold")

    # Маршрутизатор (верх)
    box(ax, 0.41, 0.73, 0.34, 0.19,
        "Маршрутизатор (router)\nОбъединяет подсети",
        face="#e8f1fb", edge=C.blue, text_color=C.blue, fontsize=11, weight="bold", lw=2.0)

    # Левая подсеть: Wi-Fi
    box(ax, 0.19, 0.04, 0.37, 0.54, "", face="#fffbf5", edge=C.orange, lw=1.3, ls="--", pad=0.01, zorder=1)
    box(ax, 0.255, 0.41, 0.24, 0.12, "Точка доступа\nWi-Fi",
        face="#fff3e6", edge=C.orange, text_color=C.orange, fontsize=10, weight="bold", zorder=3)

    wifi_devs = [(0.205, "Ноутбук"), (0.328, "Смартфон"), (0.451, "Планшет")]
    for dx, label in wifi_devs:
        box(ax, dx, 0.16, 0.094, 0.095, label, face="#ffffff", edge="#666666",
            fontsize=8.6, pad=0.005, rounding=0.015, zorder=3)
        ax.plot([0.375, dx + 0.047], [0.398, 0.262], color=C.orange, lw=1.6, ls=":", zorder=2)
    ax.text(0.375, 0.325, "радиоканал", ha="center", va="center",
            fontsize=8.8, color="#8a5a2b", zorder=4,
            bbox={"facecolor": "#fffbf5", "edgecolor": "none", "pad": 1.8})
    ax.text(0.375, 0.08, "Подсеть Wi-Fi (беспроводная)", ha="center", va="center",
            fontsize=10, color=C.orange, weight="bold", zorder=3)

    # Правая подсеть: Ethernet
    box(ax, 0.60, 0.04, 0.37, 0.54, "", face="#f6fbf6", edge=C.green, lw=1.3, ls="--", pad=0.01, zorder=1)
    box(ax, 0.665, 0.41, 0.24, 0.12, "Коммутатор\nEthernet",
        face="#edf7ee", edge=C.green, text_color=C.green, fontsize=10, weight="bold", zorder=3)

    eth_devs = [(0.615, "ПК 1"), (0.738, "ПК 2"), (0.861, "Сервер")]
    for dx, label in eth_devs:
        box(ax, dx, 0.16, 0.094, 0.095, label, face="#ffffff", edge="#666666",
            fontsize=8.6, pad=0.005, rounding=0.015, zorder=3)
        ax.plot([0.785, dx + 0.047], [0.398, 0.262], color=C.green, lw=1.6, zorder=2)
    ax.text(0.785, 0.325, "кабель", ha="center", va="center",
            fontsize=8.8, color=C.green, zorder=4,
            bbox={"facecolor": "#f6fbf6", "edgecolor": "none", "pad": 1.8})
    ax.text(0.785, 0.08, "Подсеть Ethernet (проводная)", ha="center", va="center",
            fontsize=10, color=C.green, weight="bold", zorder=3)

    # Соединения маршрутизатора с подсетями (без пересечения подписей)
    ax.plot([0.50, 0.375], [0.718, 0.542], color=C.blue, lw=2.3, zorder=2)
    ax.plot([0.66, 0.785], [0.718, 0.542], color=C.blue, lw=2.3, zorder=2)

    save(fig, "lan-and-router")


def router_mesh_failover():
    w_fig, h_fig = 7.6, 4.1
    fig, ax = new(size=(w_fig, h_fig))
    ax.set(xlim=(0, 1), ylim=(0, 1))
    ax.set_axis_off()
    aspect = w_fig / h_fig

    # Подсети А и Б
    box(ax, 0.03, 0.41, 0.17, 0.18, "Подсеть А", face="#e8f1fb", edge=C.blue,
        text_color=C.blue, fontsize=11, weight="bold")
    box(ax, 0.80, 0.41, 0.17, 0.18, "Подсеть Б", face="#e8f1fb", edge=C.blue,
        text_color=C.blue, fontsize=11, weight="bold")

    # Координаты маршрутизаторов
    nodes = {
        "R1": (0.37, 0.72),
        "R2": (0.63, 0.72),
        "R3": (0.37, 0.28),
        "R4": (0.63, 0.28),
    }
    rx_rad = 0.044
    ry_rad = rx_rad * aspect

    # Фоновые связи (вспомогательные)
    bg_edges = [
        ((0.212, 0.55), nodes["R1"]),
        (nodes["R1"], nodes["R3"]),
        (nodes["R3"], nodes["R2"]),
        (nodes["R1"], nodes["R4"]),
    ]
    for p1, p2 in bg_edges:
        ax.plot([p1[0], p2[0]], [p1[1], p2[1]], color="#cfd4dc", lw=1.6, zorder=1)

    # Нерабочий участок через отказавший R2
    ax.plot([nodes["R1"][0], nodes["R2"][0]], [nodes["R1"][1], nodes["R2"][1]],
            color=C.red, lw=1.9, ls="--", alpha=0.65, zorder=1)
    ax.plot([nodes["R2"][0], 0.788], [nodes["R2"][1], 0.55],
            color=C.red, lw=1.9, ls="--", alpha=0.65, zorder=1)

    # Рабочий обходной маршрут (зелёный)
    arrow(ax, (0.215, 0.45), (0.326, 0.328), color=C.green, lw=2.6)
    arrow(ax, (0.422, 0.28), (0.578, 0.28), color=C.green, lw=2.6)
    arrow(ax, (0.674, 0.328), (0.785, 0.45), color=C.green, lw=2.6)

    # Маршрутизаторы (ровные круги с учётом соотношения сторон)
    for name, (cx, cy) in nodes.items():
        if name == "R2":
            face, edge, tc = "#fdecea", C.red, C.red
        elif name in ("R3", "R4"):
            face, edge, tc = "#edf7ee", C.green, C.green
        else:
            face, edge, tc = "#f7f9fc", "#555555", C.ink
        circ = Ellipse((cx, cy), width=2 * rx_rad, height=2 * ry_rad,
                       facecolor=face, edgecolor=edge, linewidth=2.0, zorder=3)
        ax.add_patch(circ)
        ax.text(cx, cy, name, ha="center", va="center", color=tc,
                fontsize=11, weight="bold", zorder=4)

    # Метка отказа рядом с R2 (не перекрывает текст R2)
    rx, ry = nodes["R2"]
    bx, by = rx + 0.036, ry + 0.068
    badge = Ellipse((bx, by), width=0.038, height=0.038 * aspect,
                    facecolor=C.red, edgecolor="#ffffff", linewidth=1.5, zorder=5)
    ax.add_patch(badge)
    ax.text(bx, by, "×", ha="center", va="center", color="#ffffff",
            fontsize=11, weight="bold", zorder=6)
    ax.text(rx, 0.90, "Отказ маршрутизатора R2", ha="center", va="center",
            fontsize=10.5, color=C.red, weight="bold")

    ax.text(0.50, 0.08, "Обходной маршрут через исправные маршрутизаторы",
            ha="center", va="center", fontsize=10.8, color=C.green, weight="bold")

    save(fig, "router-mesh-failover")


def ip_distribution():
    fig, ax = new(size=(8.2, 4.3))
    ax.set(xlim=(0, 1), ylim=(0, 1))
    ax.set_axis_off()

    # Уровень 1: IANA
    box(ax, 0.25, 0.78, 0.50, 0.16,
        "IANA\nInternet Assigned Numbers Authority",
        face="#e8f1fb", edge=C.blue, text_color=C.blue, fontsize=11, weight="bold", lw=2.0)

    # Шина распределения к RIR (без пересечения текста)
    y_bus = 0.63
    ax.plot([0.50, 0.50], [0.768, y_bus], color="#7a869a", lw=1.8, zorder=1)
    ax.plot([0.11, 0.89], [y_bus, y_bus], color="#7a869a", lw=1.8, zorder=1)
    # Выделенная ветка к RIPE NCC
    ax.plot([0.305, 0.50], [y_bus, y_bus], color=C.green, lw=2.2, zorder=2)

    ax.text(0.50, 0.695, "Региональные регистраторы (RIR)", ha="center", va="center",
            fontsize=9.8, color="#444444", weight="bold", zorder=4,
            bbox={"facecolor": "#ffffff", "edgecolor": "#d6dbe3", "boxstyle": "round,pad=0.25"})

    # Уровень 2: 5 RIR
    rirs = [
        (0.03, "ARIN", "Сев. Америка", False),
        (0.225, "RIPE NCC", "Европа и Россия", True),
        (0.42, "APNIC", "Азия и Океания", False),
        (0.615, "LACNIC", "Лат. Америка", False),
        (0.81, "AFRINIC", "Африка", False),
    ]
    bw, bh, y_rir = 0.16, 0.17, 0.36
    for rx, name, region, highlight in rirs:
        cx = rx + bw / 2
        if highlight:
            box(ax, rx, y_rir, bw, bh, f"{name}\n{region}",
                face="#edf7ee", edge=C.green, text_color=C.green,
                fontsize=9.3, weight="bold", lw=2.1, pad=0.01)
            arrow(ax, (cx, y_bus + 0.002), (cx, y_rir + bh + 0.015), color=C.green, lw=2.2)
        else:
            box(ax, rx, y_rir, bw, bh, f"{name}\n{region}",
                face="#f7f9fc", edge="#666666", text_color=C.ink,
                fontsize=9.0, weight="normal", lw=1.4, pad=0.01)
            arrow(ax, (cx, y_bus + 0.002), (cx, y_rir + bh + 0.015), color="#7a869a", lw=1.6)

    # Уровень 3: провайдеры и узлы
    box(ax, 0.21, 0.06, 0.58, 0.15,
        "Провайдеры, компании и конечные узлы\n(уникальные публичные IP-адреса)",
        face="#f7f9fc", edge=C.blue, text_color=C.ink, fontsize=10.2, weight="bold")

    arrow(ax, (0.305, y_rir - 0.015), (0.38, 0.225), color=C.green, lw=2.2)
    arrow(ax, (0.50, y_rir - 0.015), (0.50, 0.225), color="#7a869a", lw=1.4, ls="--")
    arrow(ax, (0.695, y_rir - 0.015), (0.62, 0.225), color="#7a869a", lw=1.4, ls="--")

    save(fig, "ip-distribution")


def two_browsers_q():
    w_fig, h_fig = 7.8, 3.9
    fig, ax = new(size=(w_fig, h_fig))
    ax.set(xlim=(0, 1), ylim=(0, 1))
    ax.set_axis_off()
    aspect = w_fig / h_fig

    ax.text(0.19, 0.92, "Клиент", ha="center", va="center", fontsize=12.5, weight="bold")
    ax.text(0.82, 0.92, "Сервер", ha="center", va="center", fontsize=12.5, weight="bold")

    # Рамка клиента
    box(ax, 0.04, 0.15, 0.30, 0.69, "", face="#ffffff", edge=C.ink, lw=1.8, pad=0.01, rounding=0.035)
    ax.text(0.19, 0.77, "IP: 192.168.1.2", ha="center", va="center",
            fontsize=10.8, color=C.blue, weight="bold")
    box(ax, 0.075, 0.50, 0.23, 0.16, "Браузер 1", face="#edf7ee", edge=C.green,
        text_color=C.green, fontsize=11, weight="bold")
    box(ax, 0.075, 0.22, 0.23, 0.16, "Браузер 2", face="#fff3e6", edge=C.orange,
        text_color=C.orange, fontsize=11, weight="bold")

    # Рамка сервера
    box(ax, 0.67, 0.15, 0.30, 0.69, "", face="#ffffff", edge=C.ink, lw=1.8, pad=0.01, rounding=0.035)
    ax.text(0.82, 0.77, "IP: 192.168.1.100", ha="center", va="center",
            fontsize=10.8, color=C.blue, weight="bold")
    box(ax, 0.705, 0.36, 0.23, 0.20, "Веб-сервер", face="#e8f1fb", edge=C.blue,
        text_color=C.blue, fontsize=11, weight="bold")

    # Запрос снизу
    arrow(ax, (0.318, 0.28), (0.692, 0.42), color="#666666", lw=1.8)
    ax.text(0.52, 0.27, "Запрос", ha="center", va="center", fontsize=9.8, color="#555555")

    # Ответ и ровный круг с вопросом в свободном промежутке
    qx, qy = 0.45, 0.51
    arrow(ax, (0.692, 0.51), (qx + 0.033, qy), color=C.red, lw=2.3)
    ax.text(0.575, 0.59, "Ответ на\n192.168.1.2", ha="center", va="center",
            fontsize=9.6, color=C.red, weight="bold")

    qrad = 0.030
    circ = Ellipse((qx, qy), width=2 * qrad, height=2 * qrad * aspect,
                   facecolor="#fdecea", edgecolor=C.red, linewidth=2.0, zorder=4)
    ax.add_patch(circ)
    ax.text(qx, qy, "?", ha="center", va="center", fontsize=14, color=C.red, weight="bold", zorder=5)

    arrow(ax, (qx - 0.028, qy + 0.025), (0.32, 0.575), color=C.red, ls="--", lw=1.7)
    arrow(ax, (qx - 0.028, qy - 0.025), (0.32, 0.355), color=C.red, ls="--", lw=1.7)

    ax.text(0.50, 0.05, "Какому браузеру отдать пришедший ответ?",
            ha="center", va="center", fontsize=10.8, color=C.red, weight="bold")

    save(fig, "two-browsers-q")


def two_browsers_a():
    fig, ax = new(size=(8.2, 4.1))
    ax.set(xlim=(0, 1), ylim=(0, 1))
    ax.set_axis_off()

    ax.text(0.18, 0.92, "Клиент", ha="center", va="center", fontsize=12.5, weight="bold")
    ax.text(0.83, 0.92, "Сервер", ha="center", va="center", fontsize=12.5, weight="bold")

    # Рамка клиента
    box(ax, 0.03, 0.16, 0.30, 0.68, "", face="#ffffff", edge=C.ink, lw=1.8, pad=0.01, rounding=0.035)
    ax.text(0.18, 0.77, "IP: 192.168.1.2", ha="center", va="center",
            fontsize=10.6, color=C.blue, weight="bold")
    box(ax, 0.065, 0.50, 0.23, 0.16, "Браузер 1\nПорт 50298", face="#edf7ee", edge=C.green,
        text_color=C.green, fontsize=10.2, weight="bold")
    box(ax, 0.065, 0.22, 0.23, 0.16, "Браузер 2\nПорт 50312", face="#fff3e6", edge=C.orange,
        text_color=C.orange, fontsize=10.2, weight="bold", lw=2.3)

    # Рамка сервера
    box(ax, 0.68, 0.16, 0.29, 0.68, "", face="#ffffff", edge=C.ink, lw=1.8, pad=0.01, rounding=0.035)
    ax.text(0.825, 0.77, "IP: 192.168.1.100", ha="center", va="center",
            fontsize=10.6, color=C.blue, weight="bold")
    box(ax, 0.71, 0.36, 0.23, 0.20, "Веб-сервер\nПорт 80", face="#e8f1fb", edge=C.blue,
        text_color=C.blue, fontsize=10.5, weight="bold")

    # Запрос и ответ в широком среднем канале без наездов на рамки
    arrow(ax, (0.312, 0.34), (0.695, 0.49), color=C.blue, lw=2.2)
    ax.text(0.505, 0.535, "Запрос\nпорт 50312 → порт 80", ha="center", va="center",
            fontsize=9.6, color=C.blue, weight="bold")

    arrow(ax, (0.695, 0.40), (0.312, 0.25), color=C.green, lw=2.4)
    ax.text(0.505, 0.22, "Ответ\nпорт 80 → порт 50312", ha="center", va="center",
            fontsize=9.6, color=C.green, weight="bold")

    ax.text(0.50, 0.05, "Совместно используются IP-адрес и номер порта",
            ha="center", va="center", fontsize=10.2, color="#444444")

    save(fig, "two-browsers-a")


def tcpip_stack_map():
    fig, ax = new(size=(8.4, 4.4))
    ax.set(xlim=(0, 1), ylim=(0, 1))
    ax.set_axis_off()

    # Заголовки колонок с ровными промежутками
    ax.text(0.155, 0.93, "Уровень TCP/IP", ha="center", va="center", fontsize=11.5, weight="bold")
    ax.text(0.495, 0.93, "Адресация", ha="center", va="center", fontsize=11.5, weight="bold")
    ax.text(0.835, 0.93, "Оборудование и протоколы", ha="center", va="center", fontsize=11.5, weight="bold")

    rows = [
        (0.69, "Прикладной",
         "Доменные имена (DNS)\n(удобны человеку)",
         "HTTP, HTTPS, DNS, SMTP",
         "#f5f6f8", "#888888", "#555555", False),
        (0.48, "Транспортный",
         "Порт (1–65535)\nпроцесс на компьютере",
         "Связь между\nотдельными процессами",
         "#f3eaf8", C.purple, C.purple, True),
        (0.27, "Интернет",
         "IP-адрес\nкомпьютер в составной сети",
         "Маршрутизатор (router)",
         "#e8f1fb", C.blue, C.blue, True),
        (0.06, "Сетевых\nинтерфейсов",
         "MAC-адрес\nадаптер в локальной сети",
         "Точка доступа Wi-Fi,\nкоммутатор Ethernet",
         "#edf7ee", C.green, C.green, True),
    ]

    h = 0.16
    for y, layer, addr, equip, face, edge, tc, is_net_addr in rows:
        box(ax, 0.03, y, 0.25, h, layer, face=face, edge=edge, text_color=tc,
            fontsize=10.5, weight="bold", lw=1.8, pad=0.008)
        addr_tc = C.ink if is_net_addr else "#666666"
        addr_ls = "-" if is_net_addr else "--"
        box(ax, 0.34, y, 0.31, h, addr, face="#ffffff", edge=edge, text_color=addr_tc,
            fontsize=9.7, weight="bold" if is_net_addr else "normal", lw=1.5 if is_net_addr else 1.2,
            ls=addr_ls, pad=0.008)
        box(ax, 0.70, y, 0.27, h, equip, face="#ffffff", edge="#888888", text_color=C.ink,
            fontsize=9.5, weight="normal", lw=1.3, pad=0.008)

    save(fig, "tcpip-stack-map")


if __name__ == "__main__":
    lan_and_router()
    router_mesh_failover()
    ip_distribution()
    two_browsers_q()
    two_browsers_a()
    tcpip_stack_map()
