import marimo

__generated_with = "0.25.2"
app = marimo.App(width="medium", auto_download=["ipynb"])


@app.cell
def _():
    from time import perf_counter

    import marimo as mo
    import matplotlib.pyplot as plt
    import numpy as np
    import pandas as pd
    import torch
    import torch.nn as nn
    import torch.nn.functional as F

    torch.set_num_threads(4)
    return F, mo, nn, np, pd, perf_counter, plt, torch


@app.cell(hide_code=True)
def _(mo):
    mo.md(r"""
    # Модуль 3. Гроккинг как фазовый переход «Lazy → Rich» и ранняя диагностика через NTK
    ![](public/m3_1a.png)
    """)
    return


@app.cell
def _(mo, pd):
    p = 53
    n_train = 1264
    width = 256
    B = 32
    P = 2 * p * width + width * p
    _full = n_train * p
    _rows = []
    for _name, _m, _n in [("J", _full, P), ("K", _full, _full), ("G", B, P), ("K_probe", B, B)]:
        _rows.append({
            "float32": _name, "Размер": f"{_m} × {_n}",
            "Байт": 4 * _m * _n, "ГиБ (2³⁰ байт)": 4 * _m * _n / 2**30,
        })
    mo.md(pd.DataFrame(_rows).to_markdown(index=False, floatfmt=".7g"))
    return B, P, n_train, p, width


@app.cell
def _(B, F, P, n_train, nn, p, torch, width):
    _a, _b = torch.cartesian_prod(torch.arange(p), torch.arange(p)).T
    _X = torch.cat([F.one_hot(_a, p), F.one_hot(_b, p)], dim=1).float()
    _y = (_a + _b) % p
    _g = torch.Generator().manual_seed(42)
    _order = torch.randperm(len(_y), generator=_g)
    _train, _test = _order[:n_train], _order[n_train:]
    X_train, X_test = _X[_train], _X[_test]
    y_train, y_test = _y[_train], _y[_test]
    X_probe = X_train[:B]
    v = F.normalize(torch.randn(p, generator=_g), dim=0)


    def make_model(alpha, seed=42):
        torch.manual_seed(seed)
        model = nn.Sequential(
            nn.Linear(2 * p, width, bias=False),
            nn.ReLU(),
            nn.Linear(width, p, bias=False),
        )
        with torch.no_grad():
            for w in model.parameters():
                w.mul_(alpha)
        return model


    assert sum(_w.numel() for _w in make_model(1).parameters()) == P
    assert len(X_test) == 1545
    return X_probe, X_test, X_train, make_model, v, y_test, y_train


@app.cell(hide_code=True)
def _(mo):
    mo.md(r"""
    ![](public/m3_1b.png)
    """)
    return


@app.cell
def _(torch, v):
    def probe(model, X):
        def projection(params, x):
            return torch.func.functional_call(model, params, (x,)) @ v

        params = {name: w.detach() for name, w in model.named_parameters()}
        grad = torch.func.grad(projection)
        grads = torch.func.vmap(grad, in_dims=(None, 0))(params, X)
        G = torch.cat([g.flatten(1) for g in grads.values()], dim=1)
        return G @ G.T


    def cosine(K, L):
        K, L = K.double(), L.double()
        return ((K * L).sum() / (K.norm() * L.norm())).item()
    return cosine, probe


@app.cell
def _(B, F, X_probe, X_train, cosine, make_model, mo, probe, torch, y_train):
    def ten_steps(with_probe):
        model = make_model(2.5)
        opt = torch.optim.AdamW(model.parameters(), lr=3e-3, weight_decay=1.0)
        for t in range(10):
            opt.zero_grad()
            F.cross_entropy(model(X_train), y_train).backward()
            if with_probe:
                probe(model, X_probe)
            opt.step()
        return torch.nn.utils.parameters_to_vector(model.parameters()).detach()


    K0 = probe(make_model(2.5), X_probe)
    _rank = torch.linalg.matrix_rank(K0).item()
    assert K0.shape == (B, B) and _rank == B
    assert abs(cosine(K0, K0) - 1) < 1e-12
    _a, _b = ten_steps(False), ten_steps(True)
    torch.testing.assert_close(_a, _b, atol=torch.finfo(_a.dtype).eps, rtol=0)
    mo.md(rf"$K_0 \in \mathbb R^{{{B}\times{B}}},\ \mathrm{{rank}}(K_0)={_rank},\ A(0)={cosine(K0,K0):.6f},\ \max|\Delta\theta|={(_a-_b).abs().max():.2g}$")
    return (K0,)


@app.cell(hide_code=True)
def _(mo):
    mo.md(r"""
    ![](public/m3_1c.png)
    """)
    return


@app.cell
def _(cosine, mo, pd, plt, torch):
    def residual(K, X):
        overlap = X @ X.T
        result = torch.zeros_like(K)
        for count in (0, 1):
            mask = overlap == count
            if mask.any():
                result[mask] = K[mask] - K[mask].mean()
        n = len(X)
        row = result.sum(dim=1, keepdim=True)
        result -= (row + row.T) / (n - 2)
        result += row.sum() / ((n - 1) * (n - 2))
        result.fill_diagonal_(0)
        return result


    def alignment(K, L, X):
        return cosine(residual(K, X), residual(L, X))


    def kernel_stats(kernels, X):
        fig, axes = plt.subplots(1, len(kernels), figsize=(10, 4), layout="constrained")
        ref = next(iter(kernels.values()))
        rows = []
        for ax, (name, K) in zip(axes, kernels.items()):
            off = K[~torch.eye(len(K), dtype=torch.bool)]
            im = ax.imshow(K, cmap="viridis")
            ax.set_title(name)
            fig.colorbar(im, ax=ax, shrink=0.8)
            rows.append({
                "K": name, "diag": K.diag().mean().item(), "off-diag": off.mean().item(),
                "min": K.min().item(), "max": K.max().item(), "K > 0": (K > 0).float().mean().item(),
                "A raw": cosine(K, ref), "A": alignment(K, ref, X),
            })
        plt.show()
        return mo.md(pd.DataFrame(rows).to_markdown(index=False, floatfmt=".4g"))
    return alignment, kernel_stats


@app.cell
def _(K0, X_probe, alignment, kernel_stats, make_model, probe):
    _independent = probe(make_model(2.5, seed=43), X_probe)
    assert abs(alignment(K0, K0, X_probe) - 1) < 1e-12
    kernel_stats({"K₀ (seed = 42)": K0, "K₀ (seed = 43)": _independent}, X_probe)
    return


@app.cell(hide_code=True)
def _(mo):
    mo.md(r"""
    ![](public/m3_2a.png)
    """)
    return


@app.cell
def _(X_probe, make_model, mo, pd, torch):
    _rows = []
    with torch.no_grad():
        _z = make_model(1)(X_probe)
        for _alpha in [0.2, 1.0, 2.5]:
            _scaled = make_model(_alpha)(X_probe)
            _expected = _alpha**2 * _z
            torch.testing.assert_close(_scaled, _expected, rtol=1e-5, atol=1e-6)
            _rows.append({"α": _alpha, "max ∣f(x, αθ) − α² f(x, θ)∣": (_scaled - _expected).abs().max().item()})
    mo.md(pd.DataFrame(_rows).to_markdown(index=False, floatfmt=".5g"))
    return


@app.cell(hide_code=True)
def _(mo):
    mo.md(r"""
    ![](public/m3_2b.png)
    """)
    return


@app.cell
def _(F, X_test, X_train, make_model, pd, torch, y_test, y_train):
    def train(alpha, wd, steps=4000, normalize=False, snapshots=False, seed=42):
        model = make_model(alpha, seed)
        optimizer = torch.optim.AdamW(model.parameters(), lr=3e-3, weight_decay=wd)
        w1, w2 = model.parameters()
        rows, states = [], {}
        memorized = generalized = False
        first = torch.nn.utils.parameters_to_vector(model.parameters()).detach()
        for t in range(steps + 1):
            optimizer.zero_grad()
            scale = 1200 / (w1.norm() * w2.norm()) if normalize else 1
            logits = model(X_train) * scale
            loss = F.cross_entropy(logits, y_train)
            loss.backward()
            with torch.no_grad():
                if snapshots and t % 50 == 0:
                    states[t] = {k: w.clone() for k, w in model.state_dict().items()}
                train_acc = (logits.argmax(1) == y_train).double().mean().item()
                log = t % 10 == 0 or t == 1
                if log or not generalized or not memorized:
                    test = model(X_test) * scale
                    test_acc = (test.argmax(1) == y_test).double().mean().item()
                    if not memorized and train_acc >= 0.99:
                        memorized = log = True
                    if not generalized and test_acc >= 0.9:
                        generalized = log = True
                if log:
                    weights = torch.nn.utils.parameters_to_vector(model.parameters())
                    rows.append({
                        "t": t,
                        "Train Acc": train_acc,
                        "Test Acc": test_acc,
                        "Train Loss": loss.item(),
                        "Test Loss": F.cross_entropy(test, y_test).item(),
                        "‖W‖": weights.norm().item(),
                        "‖W₁‖": w1.norm().item(),
                        "‖ΔW‖/‖W₀‖": ((weights - first).norm() / first.norm()).item(),
                        "‖∇L‖": (w1.grad.square().sum() + w2.grad.square().sum()).sqrt().item(),
                        "max ∣f∣": logits.abs().max().item(),
                    })
            if t < steps:
                optimizer.step()
        return pd.DataFrame(rows).set_index("t"), states
    return (train,)


@app.cell
def _(train):
    raw_small, _unused = train(0.2, 0.0)
    _lazy, _unused = train(2.5, 0.0)
    _classic, states = train(2.5, 1.0, steps=5000, snapshots=True)
    _rich, _unused = train(0.2, 0.0, normalize=True)
    _standard, _unused = train(1.0, 1.0, steps=5000)
    runs = {
        "1. α = 2.5, WD = 0": _lazy,
        "2. α = 2.5, WD = 1": _classic,
        "3. α = 0.2, WD = 0": _rich,
        "4. α = 1, WD = 1": _standard,
    }
    return raw_small, runs, states


@app.cell
def _(mo, pd, raw_small, runs):
    _rich = list(runs.values())[2]
    _cols = ["Train Acc", "Test Acc", "‖ΔW‖/‖W₀‖", "‖W‖", "‖∇L‖", "max ∣f∣"]
    _table = pd.concat({"f": raw_small, "1200 f / (‖W₁‖ ‖W₂‖)": _rich}, names=["Логиты"])
    mo.md(_table.loc[(slice(None), [1, 100, 500, 4000]), _cols].reset_index().to_markdown(index=False, floatfmt=".4g"))
    return


@app.cell
def _(mo, pd, runs, train):
    _values = {42: list(runs.values())[2].iloc[-1]["Test Acc"]}
    for _seed in (43, 44):
        _history, _unused = train(0.2, 0.0, normalize=True, seed=_seed)
        _values[_seed] = _history.iloc[-1]["Test Acc"]
    _table = pd.DataFrame(list(_values.items()), columns=["seed", "Test Acc (α = 0.2, WD = 0)"])
    mo.md(_table.to_markdown(index=False, floatfmt=(".0f", ".4f")))
    return


@app.cell(hide_code=True)
def _(mo):
    mo.md(r"""
    ![](public/m3_2c.png)
    """)
    return


@app.cell
def _(plt, runs):
    def plot_modes(metric):
        fig, axes = plt.subplots(2, 2, figsize=(11, 6), sharex=True, sharey=True)
        for ax, (name, frame) in zip(axes.flat, runs.items()):
            for split in ["Train", "Test"]:
                column = f"{split} {metric}"
                ax.plot(frame.index, frame[column], label=column)
            ax.set(title=name, xlabel="t")
            if metric == "Loss":
                ax.set_yscale("log")
            else:
                ax.set_ylim(-0.02, 1.02)
            ax.legend()
        fig.tight_layout()
        plt.show()


    plot_modes("Acc")
    plot_modes("Loss")
    return


@app.cell
def _(mo, pd, runs):
    _rows = []
    for _name, _frame in runs.items():
        _mem = _frame.index[_frame["Train Acc"] >= 0.99].min()
        _gen = _frame.index[_frame["Test Acc"] >= 0.9].min()
        _T = _frame.index.max()
        _rows.append({
            "Режим": _name, "T": _T, "t_mem": _mem,
            "t_gen": int(_gen) if pd.notna(_gen) else f"> {_T}",
            "t_gen − t_mem": int(_gen - _mem) if pd.notna(_gen) else "∅",
            "Test Acc (4000)": f'{_frame.loc[4000, "Test Acc"]:.2%}',
            "Test Acc (T)": f'{_frame.loc[_T, "Test Acc"]:.2%}',
        })
    mo.md(pd.DataFrame(_rows).to_markdown(index=False))
    return


@app.cell(hide_code=True)
def _(mo):
    mo.md(r"""
    ![](public/m3_3a.png)
    ![](public/m3_3b.png)
    """)
    return


@app.cell
def _(np, p, width):
    def fourier(E):
        spectrum = np.fft.rfft(E, axis=1)[:, 1:]
        power = np.sum(np.abs(spectrum)**2, axis=0)
        return np.sort(power)[-5:].sum() / power.sum()


    _rng = np.random.default_rng(42)
    _noise = _rng.standard_normal((width, p))
    assert np.isclose(fourier(_noise), fourier(_noise + 100))
    _uniform_power = _rng.gamma(width, size=(10000, p // 2))
    white = np.mean(np.sort(_uniform_power, axis=1)[:, -5:].sum(1) / _uniform_power.sum(1))
    uniform = 5 / (p // 2)
    return fourier, uniform, white


@app.cell
def _(
    B,
    K0,
    X_probe,
    X_train,
    alignment,
    cosine,
    fourier,
    make_model,
    p,
    pd,
    perf_counter,
    probe,
    runs,
    states,
):
    _model = make_model(2.5)
    _large = X_train[:4 * B]
    _ref = probe(_model, _large)
    _rows = []
    for _t, _state in states.items():
        _model.load_state_dict(_state)
        _start = perf_counter()
        _K = probe(_model, X_probe)
        _A = alignment(_K, K0, X_probe)
        _time = perf_counter() - _start
        _rows.append({
            "t": _t, "A": _A, "A raw": cosine(_K, K0),
            "A (128)": alignment(probe(_model, _large), _ref, _large),
            "F_top5": fourier(_state["0.weight"][:, :p].numpy()),
            "мс": 1000 * _time,
        })

    K_end = _K
    _classic = list(runs.values())[1]
    phase = pd.DataFrame(_rows).set_index("t").join(_classic[["Train Acc", "Test Acc", "‖W₁‖"]])
    return K_end, phase


@app.cell
def _(K0, K_end, X_probe, kernel_stats):
    kernel_stats({"K₀": K0, "Kₜ": K_end}, X_probe)
    return


@app.cell
def _(mo, phase):
    mo.md(phase.loc[[0, 50, 100, 200, 500, 1000, 2000, 4000, 5000]].to_markdown(floatfmt=".4g"))
    return


@app.cell(hide_code=True)
def _(mo):
    mo.md(r"""
    ![](public/m3_3c.png)
    ![](public/m3_3d.png)
    """)
    return


@app.cell
def _(mo, pd, phase):
    def crossing(series, level, increasing):
        hits = series > level if increasing else series < level
        t = series.index[hits][0]
        prev = series.index[series.index < t][-1]
        estimate = prev + (t - prev) * (level - series[prev]) / (series[t] - series[prev])
        return t, estimate


    t_ntk, _ntk = crossing(phase.A, 0.5, False)
    t_grok, _grok = crossing(phase["Test Acc"], 0.5, True)
    _t_large, _large = crossing(phase["A (128)"], 0.5, False)
    _table = pd.DataFrame([
        ["Шаг 50", t_ntk, _t_large, t_grok, t_grok - t_ntk],
        ["Интерполяция", _ntk, _large, _grok, _grok - _ntk],
    ], columns=["t", "t_NTK", "t_NTK (128)", "t_grok", "Δt"])
    mo.vstack([
        mo.md(_table.to_markdown(index=False, floatfmt=".1f")),
        mo.md(rf"$\mathrm{{mean}}\,|A_{{32}}-A_{{128}}|={(phase.A - phase['A (128)']).abs().mean():.3f},\quad \mathrm{{median}}(t_A)={phase['мс'].median():.2f}$ мс"),
    ])
    return t_grok, t_ntk


@app.cell
def _(phase, plt, t_grok, t_ntk, uniform, white):
    _fig, _axes = plt.subplots(4, 1, figsize=(11, 10), sharex=True)
    for _key in ["Train Acc", "Test Acc"]:
        _axes[0].plot(phase.index, phase[_key], label=_key)
    _axes[0].axhline(0.5, color="0.5", ls=":")
    _axes[0].set_ylabel("Accuracy")
    _axes[1].plot(phase.index, phase["‖W₁‖"])
    _axes[1].set_ylabel(r"$\|W_1\|_F$")
    _axes[2].plot(phase.index, phase.A, label="B = 32")
    _axes[2].plot(phase.index, phase["A (128)"], ls="--", label="B = 128")
    _axes[2].axhline(0.5, color="0.5", ls=":")
    _axes[2].set_ylabel("A(t)")
    _axes[2].legend()
    _axes[3].plot(phase.index, phase.F_top5)
    _axes[3].axhline(white, color="k", ls="--", label=f"Белый шум ({white:.3f})")
    _axes[3].axhline(uniform, color="0.5", ls=":", label="5/26")
    _axes[3].set(xlabel="t", ylabel=r"$F_{\mathrm{top5}}$")
    _axes[3].legend()
    for _ax in _axes:
        _ax.axvline(t_ntk, color="C3", ls="--", label=rf"$t_{{NTK}}={t_ntk}$")
        _ax.axvline(t_grok, color="C2", ls="--", label=rf"$t_{{grok}}={t_grok}$")
        _ax.set_xlim(0, phase.index.max())
    _axes[0].legend(ncol=2)
    _fig.tight_layout()
    plt.show()
    return


if __name__ == "__main__":
    app.run()
