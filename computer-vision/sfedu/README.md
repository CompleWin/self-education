# Лабораторные работы по компьютерному зрению

В папках `Lab*` лежат готовые лабораторные работы. Во многих из них есть папка `explanation/` (или `Explanation/`) с подробным разбором в `.ipynb` и `.md`.
В папке `Teacher's` хранятся ноутбуки преподавателя, в `Presentations` слайды лекций.

Начиная с четвёртой лабораторной основной код написан в marimo. Запуск из папки лабораторной через [uv](https://docs.astral.sh/uv/getting-started/installation/):

```bash
uv run --no-project --with marimo --with numpy --with matplotlib --with opencv-python marimo edit KZ_Lab4.py
```

Той же командой создаётся новый файл marimo. Если ноутбук просит ещё библиотеку (например, `torch` и `torchvision` в седьмой лабораторной), добавь её через `--with <пакет>`.