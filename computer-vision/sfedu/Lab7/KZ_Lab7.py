import marimo

__generated_with = "0.25.2"
app = marimo.App(width="medium", auto_download=["ipynb"])


@app.cell(hide_code=True)
def _(mo):
    mo.md(r"""
    # Лабораторная 7. Классификация цифр MNIST

    Сравнить полносвязную модель, свёрточную модель и свёрточную модель с Dropout.
    """)
    return


@app.cell
def _():
    from pathlib import Path

    import marimo as mo
    import matplotlib.pyplot as plt
    import torch
    from torch import nn
    from torch.utils.data import DataLoader, TensorDataset
    from torchvision.datasets import MNIST

    seed = 42
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    if device.type == "cpu":
        torch.set_num_threads(min(4, torch.get_num_threads()))
    return (
        DataLoader,
        MNIST,
        Path,
        TensorDataset,
        device,
        mo,
        nn,
        plt,
        seed,
        torch,
    )


@app.cell(hide_code=True)
def _(mo):
    mo.md(r"""
    ## 1. Загрузить MNIST и посмотреть изображения
    """)
    return


@app.cell
def _(MNIST, Path, mo, torch):
    data_root = Path(torch.hub.get_dir()) / "datasets"
    mnist_source = MNIST(data_root, train=True, download=True)
    mnist_test = MNIST(data_root, train=False, download=True)

    def format_count(count):
        return f"{count:,}".replace(",", " ")

    _raw_image = mnist_source.data[0]
    _height, _width = _raw_image.shape
    mo.md(f"""
    Исходная обучающая выборка содержит {format_count(len(mnist_source))} изображений,
    тестовая содержит {format_count(len(mnist_test))}.

    Размер одного изображения {_height} × {_width} пикселей, тип данных `{_raw_image.dtype}`.
    У изображения один канал яркости со значениями от 0 до 255.
    """)
    return format_count, mnist_source, mnist_test


@app.cell
def _(mnist_source, plt):
    mnist_figure, _axes = plt.subplots(2, 5, figsize=(7.8, 3.8), layout="constrained")
    for _digit, _ax in enumerate(_axes.flat):
        _index = (mnist_source.targets == _digit).nonzero()[0].item()
        _ax.imshow(mnist_source.data[_index], cmap="gray", vmin=0, vmax=255)
        _ax.set_title(str(_digit))
        _ax.axis("off")
    mnist_figure.suptitle("По одному примеру каждой цифры")
    plt.close(mnist_figure)
    mnist_figure
    return


@app.cell(hide_code=True)
def _(mo):
    mo.md(r"""
    ## 2. Разделить данные и нормализовать яркости
    """)
    return


@app.cell
def _(TensorDataset, format_count, mnist_source, mnist_test, mo, seed, torch):
    _indices = torch.randperm(len(mnist_source), generator=torch.Generator().manual_seed(seed))
    train_indices, val_indices = _indices.split((55_000, 5_000))

    def image_tensor(pixels):
        return pixels.unsqueeze(1).float().div_(255.0)

    _train_images = image_tensor(mnist_source.data[train_indices])
    _val_images = image_tensor(mnist_source.data[val_indices])
    _test_images = image_tensor(mnist_test.data)
    train_std, train_mean = torch.std_mean(_train_images, correction=0)
    for _images in (_train_images, _val_images, _test_images):
        _images.sub_(train_mean).div_(train_std)

    train_data = TensorDataset(_train_images, mnist_source.targets[train_indices])
    val_data = TensorDataset(_val_images, mnist_source.targets[val_indices])
    test_data = TensorDataset(_test_images, mnist_test.targets)
    mo.md(f"""
    | Выборка | Изображения |
    | --- | ---: |
    | Обучение | {format_count(len(train_data))} |
    | Валидация | {format_count(len(val_data))} |
    | Тест | {format_count(len(test_data))} |

    Форма входа для одной цифры `{tuple(_train_images.shape[1:])}`,
    тип `{_train_images.dtype}`. После деления яркостей на 255 среднее по обучению
    равно {train_mean:.4f}, стандартное отклонение равно {train_std:.4f}.
    """)
    return test_data, train_data, val_data


@app.cell(hide_code=True)
def _(mo):
    mo.md(r"""
    ## 3. Собрать полносвязную модель

    `Flatten` собирает 28 × 28 яркостей в вектор из 784 чисел. Первый слой
    выдаёт 32 признака, ReLU обнуляет отрицательные значения. Второй слой
    выдаёт 10 логитов, по одному для каждой цифры от 0 до 9.
    """)
    return


@app.cell
def _(nn):
    class DenseClassifier(nn.Module):
        def __init__(self):
            super().__init__()
            self.layers = nn.Sequential(
                nn.Flatten(),
                nn.Linear(784, 32),
                nn.ReLU(),
                nn.Linear(32, 10),
            )

        def forward(self, images):
            return self.layers(images)

    return (DenseClassifier,)


@app.cell(hide_code=True)
def _(mo):
    mo.md(r"""
    ## 4. Настроить цикл обучения и обучить MLP
    """)
    return


@app.cell
def _(DataLoader, device, mo, nn, test_data, val_data):
    batch_size = 128
    epochs = 10
    learning_rate = 0.001
    loss_fn = nn.CrossEntropyLoss()
    val_loader = DataLoader(val_data, batch_size=batch_size)
    test_loader = DataLoader(test_data, batch_size=batch_size)
    mo.md(f"""
    Устройство `{device}`, оптимизатор Adam, скорость обучения `{learning_rate}`.
    По {epochs} эпох для каждой модели, до {batch_size} изображений в батче.
    """)
    return batch_size, epochs, learning_rate, loss_fn, test_loader, val_loader


@app.cell
def _(device, loss_fn, torch):
    def run_epoch(model, loader, optimizer=None):
        training = optimizer is not None
        model.train(training)
        loss_sum, correct = 0.0, 0

        with torch.set_grad_enabled(training):
            for images, labels in loader:
                images, labels = images.to(device), labels.to(device)
                if training:
                    optimizer.zero_grad(set_to_none=True)

                logits = model(images)
                loss = loss_fn(logits, labels)
                if training:
                    loss.backward()
                    optimizer.step()

                loss_sum += loss.item() * labels.size(0)
                correct += (logits.detach().argmax(dim=1) == labels).sum().item()

        count = len(loader.dataset)
        return loss_sum / count, correct / count

    return (run_epoch,)


@app.cell
def _(
    DataLoader,
    batch_size,
    device,
    epochs,
    learning_rate,
    run_epoch,
    seed,
    torch,
    train_data,
    val_loader,
):
    def fit(model):
        model.to(device)
        optimizer = torch.optim.Adam(model.parameters(), lr=learning_rate)
        train_loader = DataLoader(
            train_data, batch_size=batch_size, shuffle=True,
            generator=torch.Generator().manual_seed(seed),
        )

        history = []
        for epoch in range(1, epochs + 1):
            train_loss, train_acc = run_epoch(model, train_loader, optimizer)
            val_loss, val_acc = run_epoch(model, val_loader)
            history.append({
                "epoch": epoch,
                "train_loss": train_loss, "train_acc": train_acc,
                "val_loss": val_loss, "val_acc": val_acc,
            })
            print(
                f"Эпоха {epoch:2d}/{epochs} | "
                f"обучение {train_loss:.4f}, {train_acc:.2%} | "
                f"валидация {val_loss:.4f}, {val_acc:.2%}"
            )
        return history

    return (fit,)


@app.cell
def _(DenseClassifier, fit, seed, torch):
    torch.manual_seed(seed)
    mlp = DenseClassifier()
    mlp_history = fit(mlp)
    return mlp, mlp_history


@app.cell(hide_code=True)
def _(mo):
    mo.md(r"""
    ## 5. Обучить свёрточную модель

    Каждый блок выполняет свёртку 3 × 3, BatchNorm и ReLU. С шагом 2 карты
    уменьшаются с 28 × 28 до 14 × 14, затем до 7 × 7. Глобальное среднее
    оставляет по одному числу на канал. Последний слой переводит 32 числа в 10 логитов.
    """)
    return


@app.cell
def _(nn):
    class ConvClassifier(nn.Module):
        def __init__(self, dropout=0.0):
            super().__init__()
            self.features = nn.Sequential(
                nn.Conv2d(1, 16, kernel_size=3, stride=2, padding=1, bias=False),
                nn.BatchNorm2d(16),
                nn.ReLU(),
                nn.Conv2d(16, 32, kernel_size=3, stride=2, padding=1, bias=False),
                nn.BatchNorm2d(32),
                nn.ReLU(),
            )
            self.pool = nn.AdaptiveAvgPool2d((1, 1))
            self.dropout = nn.Dropout(p=dropout) if dropout else nn.Identity()
            self.classifier = nn.Linear(32, 10)

        def forward(self, images):
            features = self.features(images)
            pooled = self.pool(features).flatten(1)
            return self.classifier(self.dropout(pooled))

    return (ConvClassifier,)


@app.cell
def _(ConvClassifier, fit, seed, torch):
    torch.manual_seed(seed)
    cnn = ConvClassifier()
    cnn_history = fit(cnn)
    return cnn, cnn_history


@app.cell(hide_code=True)
def _(mo):
    mo.md(r"""
    ## 6. Проверить влияние Dropout

    Перед последним Linear слой Dropout при обучении обнуляет каждый входной
    признак с вероятностью 0,25. Начальные веса CNN и порядок батчей совпадают.
    """)
    return


@app.cell
def _(ConvClassifier, fit, seed, torch):
    torch.manual_seed(seed)
    cnn_dropout = ConvClassifier(dropout=0.25)
    dropout_history = fit(cnn_dropout)
    return cnn_dropout, dropout_history


@app.cell(hide_code=True)
def _(mo):
    mo.md(r"""
    ## 7. Сравнить кривые обучения и точность на тесте
    """)
    return


@app.cell
def _(cnn, cnn_dropout, cnn_history, dropout_history, mlp, mlp_history, plt):
    experiments = {
        "MLP": (mlp, mlp_history),
        "CNN": (cnn, cnn_history),
        "CNN с Dropout": (cnn_dropout, dropout_history),
    }

    def plot_metric(metric, title, ylabel, scale=1):
        fig, ax = plt.subplots(figsize=(8, 4.1), dpi=110, layout="constrained")
        colors = ("#305f98", "#b85c26", "#277658")
        for (name, (_, history)), color in zip(experiments.items(), colors):
            x = [row["epoch"] for row in history]
            for split, label, style in (("train", "обучение", "-"), ("val", "валидация", "--")):
                values = [scale * row[f"{split}_{metric}"] for row in history]
                ax.plot(x, values, style, color=color, marker=".", label=f"{name} · {label}")
        ax.set(title=title, xlabel="Эпоха", ylabel=ylabel, xticks=x)
        ax.grid(axis="y", alpha=0.25)
        ax.legend(ncols=2, fontsize=8)
        plt.close(fig)
        return fig

    loss_figure = plot_metric("loss", "Потери по эпохам", "Кросс-энтропия")
    loss_figure
    return experiments, plot_metric


@app.cell
def _(plot_metric):
    accuracy_figure = plot_metric("acc", "Точность по эпохам", "Доля верных ответов, %", scale=100)
    accuracy_figure
    return


@app.cell
def _(experiments, format_count, mo, run_epoch, test_loader):
    results = {}
    for _name, (_model, _history) in experiments.items():
        _, _test_acc = run_epoch(_model, test_loader)
        results[_name] = {
            "parameters": sum(parameter.numel() for parameter in _model.parameters()),
            "val_acc": _history[-1]["val_acc"],
            "test_acc": _test_acc,
        }

    _rows = [
        f"| {name} | {format_count(scores['parameters'])} | "
        f"{scores['val_acc']:.2%} | {scores['test_acc']:.2%} |"
        for name, scores in results.items()
    ]
    _test_cnn_gain = 100 * (results["CNN"]["test_acc"] - results["MLP"]["test_acc"])
    _test_dropout_gain = 100 * (results["CNN с Dropout"]["test_acc"] - results["CNN"]["test_acc"])
    mo.md("\n".join([
        "Точность моделей после последней эпохи",
        "",
        "| Модель | Параметры | Валидация | Тест |",
        "| --- | ---: | ---: | ---: |",
        *_rows,
        "",
        f"Разница на тесте между CNN и MLP составляет {_test_cnn_gain:+.2f} п.п.",
        f"После добавления Dropout тестовая точность изменилась на {_test_dropout_gain:+.2f} п.п.",
    ]))
    return


if __name__ == "__main__":
    app.run()
