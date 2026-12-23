import marimo

__generated_with = "0.25.2"
app = marimo.App(width="medium", auto_download=["ipynb"])


@app.cell
def _():
    import math

    import marimo as mo
    import matplotlib.pyplot as plt
    import numpy as np
    import pandas as pd
    import torch
    import torch.nn as nn
    import torch.nn.functional as F

    torch.set_num_threads(4)
    return F, math, mo, nn, np, pd, plt, torch


@app.cell(hide_code=True)
def _(mo):
    mo.md(r"""
    # Модуль 1. От «ленивого» NTK к $\mu$P: диагностика масштабирования через Coordinate Check
    ![](public/m1_1a.png)
    """)
    return


@app.cell
def _(torch):
    d = 64
    widths = [64, 128, 256, 512, 1024, 2048]
    _X = torch.randn(3072, d, generator=torch.Generator().manual_seed(42))
    _y = (_X[:, 0] * _X[:, 1] - _X[:, 2] * _X[:, 3])[:, None]
    X_train, X_test = _X.split([2048, 1024])
    y_train, y_test = _y.split([2048, 1024])
    return X_test, X_train, d, widths, y_test, y_train


@app.cell
def _(F, math, nn, torch):
    class SGDMLP(nn.Module):
        def __init__(self, d_in, width, ntk):
            super().__init__()
            self.fc1 = nn.Linear(d_in, width, bias=False)
            self.fc2 = nn.Linear(width, width, bias=False)
            self.fc3 = nn.Linear(width, 1, bias=False)
        
            self.s1 = math.sqrt(d_in) if ntk else 1
            self.s2 = math.sqrt(width) if ntk else 1
        
            nn.init.normal_(self.fc1.weight, std=1 if ntk else 1 / math.sqrt(d_in))
            nn.init.normal_(self.fc2.weight, std=1 if ntk else 1 / math.sqrt(width))
            nn.init.normal_(self.fc3.weight, std=1 if ntk else 1 / width)

        def forward(self, x):
            z1 = self.fc1(x) / self.s1
            z2 = self.fc2(F.gelu(z1)) / self.s2
            out = self.fc3(F.gelu(z2)) / self.s2
            return out, z1, z2


    def make_sgd(d_in, width, mode, lr):
        model = SGDMLP(d_in, width, ntk=mode == "NTK")
        if mode == "NTK":
            return model, torch.optim.SGD(model.parameters(), lr=lr)
        optimizer = torch.optim.SGD([
            {"params": model.fc1.parameters(), "lr": lr * width / d_in},
            {"params": model.fc2.parameters(), "lr": lr},
            {"params": model.fc3.parameters(), "lr": lr / width},
        ])
        return model, optimizer

    return SGDMLP, make_sgd


@app.cell(hide_code=True)
def _(mo):
    mo.md(r"""
    ![](public/m1_1b.png)
    """)
    return


@app.cell
def _(F, pd, torch, widths):
    def train_step(model, optimizer, x, y):
        optimizer.zero_grad()
        loss = F.mse_loss(model(x)[0], y)
        loss.backward()
        optimizer.step()
        return loss.item()


    @torch.no_grad()
    def coordinates(model, x):
        out, z1, z2 = model(x)
        values = {"Δ₁": z1, "Δ₂": z2, "Δout": out}
        if model.fc2.bias is not None:
            values["Δb₂"] = model.fc2.bias
        return {k: v.detach().clone() for k, v in values.items()}


    def coordinate_check(make_model, mode, x, y, lr, repeats=3):
        rows = []
        for width in widths:
            for seed in range(repeats):
                torch.manual_seed(seed)
                model, optimizer = make_model(x.shape[1], width, mode, lr)
                initial = coordinates(model, x)
                for t in range(1, 11):
                    train_step(model, optimizer, x, y)
                    current = coordinates(model, x)
                    delta = {k: (v - initial[k]).abs().mean().item() for k, v in current.items()}
                    rows.append({"n": width, "t": t, **delta})
        return pd.DataFrame(rows).groupby(["t", "n"]).mean().reset_index()

    return coordinate_check, train_step


@app.cell
def _(mo, np, pd, plt, widths):
    def plot_check(checks):
        labels = next(iter(checks.values())).columns[2:]
        fig, axes = plt.subplots(len(checks), len(labels), figsize=(12, 3 * len(checks)), squeeze=False)
        rows = []
        for axs, (mode, frame) in zip(axes, checks.items()):
            for t in [1, 5, 10]:
                data = frame[frame.t == t]
                row = {"Режим": mode, "t": t}
                for ax, name in zip(axs, labels):
                    gamma = np.polyfit(np.log(data.n), np.log(data[name]), 1)[0]
                    row[name.replace("Δ", "γ")] = gamma
                    ax.loglog(data.n, data[name], "o-", label=f"t = {t}")
                    ax.set(title=f"{mode}, {name}", xlabel="n")
                    ax.set_xticks(widths[::2] + [widths[-1]], widths[::2] + [widths[-1]])
                    ax.minorticks_off()
                rows.append(row)
            axs[0].legend()
        fig.tight_layout()
        plt.show()
        return mo.md(pd.DataFrame(rows).to_markdown(index=False, floatfmt=".3f"))

    return (plot_check,)


@app.cell
def _(X_train, coordinate_check, make_sgd, plot_check, y_train):
    _checks = {
        _mode: coordinate_check(make_sgd, _mode, X_train[:64], y_train[:64], 0.05, repeats=10)
        for _mode in ["NTK", "μP"]
    }
    plot_check(_checks)
    return


@app.cell(hide_code=True)
def _(mo):
    mo.md(r"""
    ![](public/m1_2a.png)
    """)
    return


@app.cell
def _(F, math, nn, torch):
    class BuggyMuPMLP(nn.Module):
        def __init__(self, d_in: int, width: int):
            super().__init__()
            self.fc1 = nn.Linear(d_in, width, bias=True)
            self.fc2 = nn.Linear(width, width, bias=True)
            self.fc3 = nn.Linear(width, 1, bias=False)

            nn.init.normal_(self.fc1.weight, std=1.0 / math.sqrt(d_in))
            nn.init.zeros_(self.fc1.bias)
            nn.init.normal_(self.fc2.weight, std=1.0 / math.sqrt(width))
            nn.init.zeros_(self.fc2.bias)
            nn.init.normal_(self.fc3.weight, std=1.0 / math.sqrt(width))

        def forward(self, x):
            z1 = self.fc1(x)
            z2 = self.fc2(F.gelu(z1))
            out = self.fc3(F.gelu(z2))
            return out, z1, z2


    def buggy_adam(d_in, width, mode, base_lr):
        model = BuggyMuPMLP(d_in, width)
        optimizer = torch.optim.AdamW([
            {"params": model.fc1.parameters(), "lr": base_lr / width},
            {"params": model.fc2.parameters(), "lr": base_lr / math.sqrt(width)},
            {"params": model.fc3.parameters(), "lr": base_lr / width},
        ], weight_decay=0.0)
        return model, optimizer

    return BuggyMuPMLP, buggy_adam


@app.cell(hide_code=True)
def _(mo):
    mo.md(r"""
    ![](public/m1_2b.png)
    ![](public/m1_2c.png)
    """)
    return


@app.cell
def _(buggy_adam, coordinate_check, plot_check, torch):
    _g = torch.Generator().manual_seed(42)
    x_probe = torch.randn(16, 16, generator=_g)
    _w = torch.randn(16, 1, generator=_g) / 4
    y_probe = torch.sin(x_probe @ _w) + 0.5

    _buggy = coordinate_check(buggy_adam, "Buggy", x_probe, y_probe, 1e-2)
    plot_check({"Buggy": _buggy})
    return x_probe, y_probe


@app.cell
def _(BuggyMuPMLP, F, math, nn, torch):
    class StandardMLP(nn.Module):
        def __init__(self, d_in, width):
            super().__init__()
            self.fc1 = nn.Linear(d_in, width)
            self.fc2 = nn.Linear(width, width)
            self.fc3 = nn.Linear(width, 1, bias=False)

        def forward(self, x):
            z1 = self.fc1(x)
            z2 = self.fc2(F.gelu(z1))
            return self.fc3(F.gelu(z2)), z1, z2


    class MuPMLP(BuggyMuPMLP):
        def __init__(self, d_in, width):
            super().__init__(d_in, width)
            with torch.no_grad():
                self.fc3.weight.div_(math.sqrt(width))


    def make_adam(d_in, width, mode, base_lr, base_width=1):
        if mode == "SP":
            model = StandardMLP(d_in, width)
            groups = model.parameters()
        else:
            model = MuPMLP(d_in, width)
            groups = [
                {"params": model.fc1.parameters(), "lr": base_lr},
                {"params": [model.fc2.bias], "lr": base_lr},
                {"params": [model.fc2.weight], "lr": base_lr * base_width / width},
                {"params": [model.fc3.weight], "lr": base_lr * math.sqrt(base_width) / width},
            ]
        optimizer = torch.optim.AdamW(groups, lr=base_lr, eps=1e-12, weight_decay=0.0)
        return model, optimizer

    return (make_adam,)


@app.cell
def _(coordinate_check, make_adam, plot_check, x_probe, y_probe):
    _fixed = coordinate_check(make_adam, "μP", x_probe, y_probe, 1e-2)
    plot_check({"μP": _fixed})
    return


@app.cell(hide_code=True)
def _(mo):
    mo.md(r"""
    ![](public/m1_3a.png)
    """)
    return


@app.cell
def _(
    F,
    X_test,
    X_train,
    d,
    make_adam,
    np,
    torch,
    train_step,
    y_test,
    y_train,
):
    @torch.no_grad()
    def scores(model):
        train = F.mse_loss(model(X_train)[0], y_train).item()
        test = F.mse_loss(model(X_test)[0], y_test).item()
        return train, test


    def fit_adam(mode, width, lr, seed=123):
        torch.manual_seed(42)
        model, optimizer = make_adam(d, width, mode, lr, base_width=d)
        w0 = model.fc1.weight.detach().clone()
        generator = torch.Generator().manual_seed(seed)
        for epoch in range(15):
            order = torch.randperm(len(X_train), generator=generator)
            for idx in order.split(128):
                loss = train_step(model, optimizer, X_train[idx], y_train[idx])
                if not np.isfinite(loss):
                    return np.nan, np.nan, None, w0
        train, test = scores(model)
        if not np.isfinite(train + test):
            return np.nan, np.nan, None, w0
        return train, test, model.fc1.weight.detach() - w0, w0

    return fit_adam, scores


@app.cell
def _(fit_adam, np, pd):
    _rows = []
    for _mode in ["SP", "μP"]:
        for _n in [64, 256, 1024]:
            for _lr in np.logspace(-4, -1, 10):
                _train, _test, _update, _w = fit_adam(_mode, _n, float(_lr))
                _rows.append({
                    "Режим": _mode, "n": _n, "base_lr": _lr,
                    "Train MSE": _train, "Test MSE": _test,
                })

    results = pd.DataFrame(_rows)
    best = results.loc[results.groupby(["Режим", "n"])["Test MSE"].idxmin()]
    return best, results


@app.cell
def _(best, mo, plt, results):
    _fig, _axes = plt.subplots(1, 2, figsize=(11, 4), sharey=True)
    for _ax, (_name, _frame) in zip(_axes, results.groupby("Режим")):
        for _width, _part in _frame.groupby("n"):
            _line, = _ax.loglog(_part.base_lr, _part["Test MSE"], "o-", label=f"n = {_width}")
            _min = _part.loc[_part["Test MSE"].idxmin()]
            _ax.scatter(_min.base_lr, _min["Test MSE"], s=130, facecolor="none", edgecolor=_line.get_color())
        _ax.set(title=f"{_name} + AdamW", xlabel="base_lr", ylabel="Test MSE")
        _ax.legend()
    _fig.tight_layout()
    plt.show()
    mo.md(best.to_markdown(index=False, floatfmt=".6g"))
    return


@app.cell(hide_code=True)
def _(mo):
    mo.md(r"""
    ![](public/m1_3b.png)
    """)
    return


@app.cell
def _(SGDMLP, X_train, d, pd, scores, torch, train_step, y_train):
    def fit_ntk():
        torch.manual_seed(42)
        model = SGDMLP(d, 1024, ntk=True)
        optimizer = torch.optim.SGD(model.parameters(), lr=2.5, momentum=0.95)
        w0 = model.fc1.weight.detach().clone()
        history = []
        for t in range(301):
            if t % 10 == 0:
                train, test = scores(model)
                history.append({"t": t, "Train MSE": train, "Test MSE": test})
                if train < 0.002 or t == 300:
                    break
            train_step(model, optimizer, X_train, y_train)
        return pd.DataFrame(history), model.fc1.weight.detach() - w0, w0

    return (fit_ntk,)


@app.cell
def _(fit_ntk, plt):
    ntk_curve, ntk_delta, ntk_w0 = fit_ntk()
    assert ntk_curve["Train MSE"].iloc[-1] < 0.01
    _ax = ntk_curve.plot(x="t", logy=True, ylabel="MSE", title="NTK + SGD")
    plt.show()
    return ntk_curve, ntk_delta, ntk_w0


@app.cell
def _(best, d, fit_adam, mo, ntk_curve, ntk_delta, ntk_w0, pd, torch):
    _U = torch.eye(d)[:, :4]

    def energy(delta):
        return ((delta @ _U).square().sum() / delta.square().sum()).item()


    _lr = float(best[(best["Режим"] == "μP") & (best.n == 64)].base_lr.iloc[0])
    _runs = [fit_adam("μP", 1024, _lr, seed) for seed in range(123, 127)]
    _train, _test, _dw, _w0 = _runs[0]
    _mean_dw = torch.stack([_run[2] for _run in _runs]).mean(0)

    _rows = []
    for _name, _train_mse, _test_mse, _delta, _initial in [
        ("NTK + SGD", *ntk_curve.iloc[-1, 1:], ntk_delta, ntk_w0),
        ("μP + AdamW", _train, _test, _dw, _w0),
    ]:
        _rows.append({
            "Режим": _name,
            "Train MSE": _train_mse,
            "Test MSE": _test_mse,
            r"$E_{\rm sig}$": f"{energy(_delta):.2%}",
            r"$k/d$": f"{4/d:.2%}",
            r"$\Vert\Delta W_1\Vert_F/\Vert W_1(0)\Vert_F$": f"{_delta.norm() / _initial.norm():.3f}",
        })
    mo.vstack([
        mo.md(pd.DataFrame(_rows).to_markdown(index=False, floatfmt=".5g")),
        mo.md(rf"$E_{{\rm sig}}(\overline{{\Delta W_1}})$ (μP, $M={len(_runs)}$) = {energy(_mean_dw):.2%}"),
    ])
    return


if __name__ == "__main__":
    app.run()
