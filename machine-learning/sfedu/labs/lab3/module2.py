import marimo

__generated_with = "0.25.2"
app = marimo.App(width="medium", auto_download=["ipynb"])


@app.cell
def _():
    import marimo as mo
    import matplotlib.pyplot as plt
    import numpy as np
    import pandas as pd
    import scipy.linalg as la
    from scipy.stats import wishart
    return la, mo, np, pd, plt, wishart


@app.cell(hide_code=True)
def _(mo):
    mo.md(r"""
    # Модуль 2. Анатомия переобучения: «ложный» Double Descent, истинный Benign Overfitting и парадокс насыщения Scaling Laws
    ![](public/m2_1a.png)
    """)
    return


@app.cell
def _(la, np, pd):
    n0 = 80
    sigma = 0.5

    def isotropic_run(p, rng):
        X = rng.standard_normal((n0, p))
        y = X[:, 0] + sigma * rng.standard_normal(n0)
        if abs(p - n0) <= 10:
            U, s, Vt = la.svd(X, full_matrices=False)
            variance = sigma**2 * np.sum(1 / s**2)
            bias2 = 0.0 if p <= n0 else 1 - Vt[:, 0] @ Vt[:, 0]
            w = Vt.T @ ((U.T @ y) / s)
        elif p < n0:
            factor = la.cho_factor(X.T @ X)
            variance = sigma**2 * np.trace(la.cho_solve(factor, np.eye(p)))
            bias2 = 0.0
            w = la.cho_solve(factor, X.T @ y)
        else:
            factor = la.cho_factor(X @ X.T)
            inv = la.cho_solve(factor, np.eye(n0))
            variance = sigma**2 * np.trace(inv)
            bias2 = 1 - X[:, 0] @ inv @ X[:, 0]
            w = X.T @ (inv @ y)
        return {
            "p": p, "Bias²": bias2, "Variance": variance, "R": bias2 + variance,
            "‖ŵ‖": la.norm(w), "ŵ₁": w[0], "Train MSE": np.mean((X @ w - y)**2),
        }


    _rng = np.random.default_rng(42)
    _grid = np.unique(np.r_[np.geomspace(10, 2000, 100).round(), np.arange(60, 101)]).astype(int)
    isotropic = pd.DataFrame([isotropic_run(_p, _rng) for _p in _grid for _ in range(20)])
    return isotropic, n0, sigma


@app.cell
def _(isotropic, n0, plt):
    medians = isotropic.groupby("p").median()
    _fig, _axes = plt.subplots(1, 3, figsize=(13, 4))
    for _ax, _title, _xlim in zip(
        _axes, [r"$p \leq n$", r"$p \approx n$", r"$p > n$"], [(10, 80), (58, 102), (105, 2000)]
    ):
        for _name in ["Bias²", "Variance", "R"]:
            _ax.plot(medians.index, medians[_name], label=_name, ls="--" if _name == "Variance" else "-",
                     lw=2.5 if _name == "Variance" else 1.4, zorder=3 if _name == "Variance" else 2)
        _ax.axhline(1, color="k", ls=":", label=r"$\|w^*\|^2=1$")
        _ax.set(xlim=_xlim, xlabel="p", title=_title)
    _axes[0].set_ylim(-0.06, 3)
    _axes[0].legend()
    _axes[1].set_yscale("symlog", linthresh=0.2)
    _axes[1].set_ylim(-0.02, 1.5 * medians.R.max())
    _axes[1].axvline(n0, color="0.5", ls=":")
    _axes[2].set_xscale("log")
    _axes[2].set_xticks([110, 200, 400, 800, 2000], [110, 200, 400, 800, 2000])
    _axes[2].minorticks_off()
    _axes[2].set_ylim(0, 1.12)
    _fig.tight_layout()
    plt.show()
    return (medians,)


@app.cell(hide_code=True)
def _(mo):
    mo.md(r"""
    ![](public/m2_1b.png)
    """)
    return


@app.cell
def _(medians, mo, n0, np, sigma):
    _p = medians.index.to_numpy()
    _tail = medians.loc[_p > n0 + 1]
    _p_min = _tail.R.idxmin()
    _table = medians.loc[sorted({40, 80, 81, 100, int(_p_min), 2000})].copy()
    _table[r"$\mathbb E[\hat w_1]$"] = np.minimum(1, n0 / _table.index)
    _table[r"$\mathbb E[R]$"] = [
        sigma**2 * p / (n0 - p - 1) if p < n0 - 1 else
        1 - n0 / p + sigma**2 * n0 / (p - n0 - 1) if p > n0 + 1 else np.inf
        for p in _table.index
    ]
    mo.md(_table.to_markdown(floatfmt=".4g"))
    return


@app.cell(hide_code=True)
def _(mo):
    mo.md(r"""
    ![](public/m2_2a.png)
    ![](public/m2_2b.png)
    """)
    return


@app.cell
def _(mo, np, pd):
    p = 4000
    sizes = [20, 40, 80, 160, 320, 600]
    w_star = np.r_[np.full(4, 0.5), np.zeros(p - 4)]
    spectra = {
        "Изотропный": np.ones(p),
        "Степенной": np.arange(1, p + 1, dtype=float)**(-1.5),
        "Двухмасштабный": np.r_[np.ones(4), np.full(p - 4, 2 / (p - 4))],
    }

    def effective_ranks(lam, k):
        tail = lam[k:]
        return tail.sum() / tail[0], tail.sum()**2 / (tail @ tail)


    _rows = []
    for _name, _lam in spectra.items():
        _r4, _R4 = effective_ranks(_lam, 4)
        _rows.append({
            "Спектр": _name, "r₀": effective_ranks(_lam, 0)[0], "r₄": _r4, "R₄": _R4,
        })

    _power = pd.DataFrame(
        [(_n, *effective_ranks(spectra["Степенной"], _n)) for _n in sizes],
        columns=["n", "rₙ", "Rₙ"],
    )
    mo.vstack([mo.md(_table.to_markdown(index=False, floatfmt=".3f")) for _table in [pd.DataFrame(_rows), _power]])
    return effective_ranks, p, sizes, spectra, w_star


@app.cell(hide_code=True)
def _(mo):
    mo.md(r"""
    ![](public/m2_2c.png)
    """)
    return


@app.cell
def _(la, np, pd, sigma, sizes, spectra, w_star):
    def interpolate(X, lam, rng):
        factor = la.cho_factor(X @ X.T)
        X_plus = la.cho_solve(factor, X).T
        signal = X @ w_star
        bias2 = lam @ (X_plus @ signal - w_star)**2
        variance = sigma**2 * (lam @ np.einsum("ij,ij->i", X_plus, X_plus))
        y = signal + sigma * rng.standard_normal(len(X))
        w = X_plus @ y
        tail = w[4:]**2
        return {
            "Bias²": bias2, "Variance": variance, "R": bias2 + variance,
            "Train MSE": np.mean((X @ w - y)**2),
            "‖ŵ_tail‖²": tail.sum(), "ŵ_tailᵀΣ_tailŵ_tail": lam[4:] @ tail,
        }


    _rng = np.random.default_rng(123)
    _rows = []
    for _name, _lam in spectra.items():
        for _ in range(20):
            _X = _rng.standard_normal((max(sizes), len(_lam))) * np.sqrt(_lam)
            for _n in sizes:
                _rows.append({"Спектр": _name, "n": _n, **interpolate(_X[:_n], _lam, _rng)})

    interpolation = pd.DataFrame(_rows)
    assert interpolation["Train MSE"].max() < 1e-20
    return (interpolation,)


@app.cell
def _(interpolation, mo, plt, sigma):
    def plot_risk(ax, data, name):
        grouped = data.groupby("n")
        for metric in ["Bias²", "Variance", "R"]:
            values = grouped[metric]
            mean = values.mean()
            line, = ax.semilogy(mean.index, mean, "o-", label=metric)
            ax.fill_between(mean.index, values.quantile(0.1), values.quantile(0.9),
                            color=line.get_color(), alpha=0.15)
        ax.axhline(sigma**2, color="k", ls="--", label=r"$\sigma^2$")
        ax.set(title=name, xlabel="n", xscale="log")
        ax.set_xticks(mean.index, mean.index)
        ax.minorticks_off()


    _fig, _axes = plt.subplots(1, 3, figsize=(13, 4))
    for _ax, (_name, _data) in zip(_axes, interpolation.groupby("Спектр", sort=False)):
        plot_risk(_ax, _data, _name)
    _axes[0].legend(fontsize=9)
    _fig.tight_layout()
    plt.show()
    _max_mse = interpolation.groupby("n")["Train MSE"].max()
    mo.md(_max_mse.to_frame("max Train MSE").to_markdown(floatfmt=".2e"))
    return (plot_risk,)


@app.cell(hide_code=True)
def _(mo):
    mo.md(r"""
    ![](public/m2_2d.png)
    ![](public/m2_2e.png)
    """)
    return


@app.cell
def _(la, np, pd, sigma, sizes, w_star, wishart):
    def growing_run(n, rng):
        q = n**2
        tail_var = 2 / q
        head = rng.standard_normal((n, 4))
        tail_gram = tail_var * wishart.rvs(df=q, scale=np.eye(n), random_state=rng)
        gram = head @ head.T + tail_gram
        factor = la.cho_factor(gram)
        inv = la.cho_solve(factor, np.eye(n))
        signal = head @ w_star[:4]
        c = inv @ signal
        bias2 = la.norm(head.T @ c - w_star[:4])**2 + tail_var * (c @ tail_gram @ c)
        variance = sigma**2 * (la.norm(head.T @ inv)**2 + tail_var * np.sum(inv * (tail_gram @ inv)))
        y = signal + sigma * rng.standard_normal(n)
        return {
            "n": n, "p": 4 + q, "Bias²": bias2, "Variance": variance, "R": bias2 + variance,
            "Train MSE": np.mean((gram @ (inv @ y) - y)**2),
        }


    _rng = np.random.default_rng(1024)
    growing = pd.DataFrame([growing_run(_n, _rng) for _n in sizes for _ in range(20)])
    assert growing["Train MSE"].max() < 1e-20
    return (growing,)


@app.cell
def _(growing, interpolation, mo, np, p, plot_risk, plt):
    _fixed = interpolation[interpolation["Спектр"] == "Двухмасштабный"]
    _fig, _axes = plt.subplots(1, 2, figsize=(10, 4), sharey=True)
    plot_risk(_axes[0], _fixed, "p = 4000")
    plot_risk(_axes[1], growing, r"$p = 4 + n^2$")
    _axes[1].legend()
    _fig.tight_layout()
    plt.show()

    _tail = _fixed.groupby("n").mean(numeric_only=True)
    _tail["R(n² + 4)"] = growing.groupby("n").R.mean()
    mo.vstack([
        mo.md(_tail.drop(columns="Train MSE").to_markdown(floatfmt=".4g")),
        mo.md(rf"$n_{{\min}} \approx {np.sqrt(4*(p-4)):.1f},\quad \hat n_{{\min}}={_tail.Variance.idxmin()}$"),
    ])
    return


@app.cell(hide_code=True)
def _(mo):
    mo.md(r"""
    ![](public/m2_3a.png)
    """)
    return


@app.cell
def _(la, np):
    alpha = 1.6
    betas = {"A": 2.2, "B": 5.5}
    scale_sizes = [20, 35, 60, 100, 160, 250]
    k = np.arange(1, 15001, dtype=float)
    eigenvalues = k**(-alpha)
    energy = k[:, None]**(-np.array(list(betas.values())))
    targets = np.sqrt(energy / energy.sum(axis=0) / eigenvalues[:, None])
    assert np.allclose(eigenvalues @ targets**2, 1)


    def scaling_run(rng, penalties):
        X = rng.standard_normal((max(scale_sizes), len(k))) * np.sqrt(eigenvalues)
        gram = X @ X.T
        Y = X @ targets
        rows = []
        for n in scale_sizes:
            mu = eigenvalues[n:].sum()
            for factor in penalties:
                G = gram[:n, :n].copy()
                G.flat[::n + 1] += factor * mu
                coef = la.cho_solve(la.cho_factor(G), Y[:n])
                delta = X[:n].T @ coef - targets
                loss = eigenvalues @ (delta**2)
                rows.append({"n": n, "λ/μ": factor, "A": loss[0], "B": loss[1]})
        return rows
    return alpha, betas, scaling_run


@app.cell
def _(alpha, betas, mo, np, pd, plt, scaling_run):
    def slope(values):
        return -np.polyfit(np.log(values.index), np.log(values), 1)[0]


    _rng = np.random.default_rng(42)
    scaling = pd.DataFrame([
        _row for _ in range(25) for _row in scaling_run(_rng, [0, 0.1, 1, 10])
    ])
    assert (scaling[["A", "B"]] > 0).all().all()
    _baseline = scaling[scaling["λ/μ"] == 0].groupby("n")
    _rows = []
    _fig, _ax = plt.subplots(figsize=(7, 4))
    for _label, _beta in betas.items():
        _values = _baseline[_label]
        _mean = _values.mean()
        _nu = slope(_mean)
        _line, = _ax.loglog(_mean.index, _mean, "o-", label=rf"{_label}, $\hat\nu={_nu:.2f}$")
        _ax.fill_between(_mean.index, _values.quantile(0.1), _values.quantile(0.9),
                         color=_line.get_color(), alpha=0.2)
        _rows.append({
            "Цель": _label, "β": _beta, "β − 1": _beta - 1, "2α": 2 * alpha,
            "ν": min(_beta - 1, 2 * alpha), "ν̂": _nu,
        })
    _ax.set(xlabel="n", ylabel="L(n)")
    _ax.set_xticks(_mean.index, _mean.index)
    _ax.minorticks_off()
    _ax.legend()
    _fig.tight_layout()
    plt.show()
    mo.md(pd.DataFrame(_rows).to_markdown(index=False, floatfmt=".3f"))
    return scaling, slope


@app.cell(hide_code=True)
def _(mo):
    mo.md(r"""
    ![](public/m2_3b.png)
    """)
    return


@app.cell
def _(alpha, mo, pd, plt, scaling, slope):
    _fig, _ax = plt.subplots(figsize=(7, 4))
    _rows = []
    for _factor, _frame in scaling.groupby("λ/μ"):
        _mean = _frame.groupby("n").B.mean()
        _nu = slope(_mean)
        _ax.loglog(_mean.index, _mean, "o-", label=rf"$\lambda/\mu={_factor:g}$")
        _rows.append({"λ/μ": _factor, "ν̂": _nu, "2α": 2 * alpha, "L(250)": _mean.iloc[-1]})
    _ax.set(xlabel="n", ylabel=r"$L_B(n)$")
    _ax.set_xticks(_mean.index, _mean.index)
    _ax.minorticks_off()
    _ax.legend()
    _fig.tight_layout()
    plt.show()
    mo.md(pd.DataFrame(_rows).to_markdown(index=False, floatfmt=".5g"))
    return


if __name__ == "__main__":
    app.run()
