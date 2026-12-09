import marimo

__generated_with = "0.25.2"
app = marimo.App(width="medium", auto_download=["ipynb"])


@app.cell
def _():
    from pathlib import Path

    import marimo as mo
    import matplotlib.pyplot as plt
    import torch
    from torch import nn
    from torch.utils.data import DataLoader, TensorDataset
    from torchvision.datasets import MNIST

    device = torch.device("cpu")
    return DataLoader, MNIST, Path, TensorDataset, device, mo, nn, plt, torch


@app.cell
def _(MNIST, Path, mo, torch):
    data_root = Path(torch.hub.get_dir()) / "datasets"
    mnist_source = MNIST(data_root, train=True, download=True)
    mnist_test = MNIST(data_root, train=False, download=True)

    _raw_image = mnist_source.data[0]
    _height, _width = _raw_image.shape
    mo.md(f"{_height} × {_width} пикселей, тип `{_raw_image.dtype}`, 1 канал.")
    return mnist_source, mnist_test


@app.cell
def _(mnist_source, plt):
    mnist_figure, _axes = plt.subplots(2, 5, figsize=(7.8, 3.8), layout="constrained")
    for _digit, _ax in enumerate(_axes.flat):
        _index = (mnist_source.targets == _digit).nonzero()[0].item()
        _ax.imshow(mnist_source.data[_index], cmap="gray", vmin=0, vmax=255)
        _ax.set_title(str(_digit))
        _ax.axis("off")
    plt.close(mnist_figure)
    mnist_figure
    return


@app.cell
def _(TensorDataset, mnist_source, mnist_test, torch):
    _indices = torch.randperm(len(mnist_source))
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
    return test_data, train_data, val_data


@app.cell
def _(nn):
    class DenseClassifier(nn.Module):
        def __init__(self):
            super().__init__()
            # На входе 28 × 28 = 784 значения яркости, на выходе 10 логитов для цифр 0–9.
            self.layers = nn.Sequential(
                nn.Flatten(),
                nn.Linear(784, 32),
                nn.ReLU(),
                nn.Linear(32, 10),
            )

        def forward(self, images):
            return self.layers(images)

    return (DenseClassifier,)


@app.cell
def _(DataLoader, nn, test_data, val_data):
    batch_size = 128
    epochs = 10
    learning_rate = 0.001
    loss_fn = nn.CrossEntropyLoss()
    val_loader = DataLoader(val_data, batch_size=batch_size)
    test_loader = DataLoader(test_data, batch_size=batch_size)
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
    torch,
    train_data,
    val_loader,
):
    def fit(model):
        model.to(device)
        optimizer = torch.optim.Adam(model.parameters(), lr=learning_rate)
        train_loader = DataLoader(train_data, batch_size=batch_size, shuffle=True)

        history = []
        for epoch in range(1, epochs + 1):
            train_loss, train_acc = run_epoch(model, train_loader, optimizer)
            val_loss, val_acc = run_epoch(model, val_loader)
            history.append({
                "epoch": epoch,
                "train_loss": train_loss, "train_acc": train_acc,
                "val_loss": val_loss, "val_acc": val_acc,
            })
        return history

    return (fit,)


@app.cell
def _(DenseClassifier, fit):
    mlp = DenseClassifier()
    mlp_history = fit(mlp)
    return mlp, mlp_history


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
def _(ConvClassifier, fit):
    cnn = ConvClassifier()
    cnn_history = fit(cnn)
    return (cnn,)


@app.cell
def _(ConvClassifier, fit):
    cnn_dropout = ConvClassifier(dropout=0.25)
    dropout_history = fit(cnn_dropout)
    return (cnn_dropout,)


@app.cell
def _(mlp_history, plt):
    def plot_metric(metric, ylabel, scale=1):
        fig, ax = plt.subplots(figsize=(8, 4.1), dpi=110, layout="constrained")
        epochs = [row["epoch"] for row in mlp_history]
        for split, label, style in (("train", "Обучение", "-"), ("val", "Валидация", "--")):
            values = [scale * row[f"{split}_{metric}"] for row in mlp_history]
            ax.plot(epochs, values, style, marker=".", label=label)
        ax.set(xlabel="Эпоха", ylabel=ylabel, xticks=epochs)
        ax.grid(axis="y", alpha=0.25)
        ax.legend()
        plt.close(fig)
        return fig

    loss_figure = plot_metric("loss", "Кросс-энтропия")
    loss_figure
    return (plot_metric,)


@app.cell
def _(plot_metric):
    accuracy_figure = plot_metric("acc", "Точность, %", scale=100)
    accuracy_figure
    return


@app.cell
def _(cnn, cnn_dropout, mlp, mo, run_epoch, test_loader):
    _rows = ["| Модель | Точность на тесте |", "| --- | ---: |"]
    for _name, _model in (("MLP", mlp), ("CNN", cnn), ("CNN с Dropout", cnn_dropout)):
        _, _test_acc = run_epoch(_model, test_loader)
        _rows.append(f"| {_name} | {_test_acc:.2%} |")
    mo.md("\n".join(_rows))
    return


if __name__ == "__main__":
    app.run()
