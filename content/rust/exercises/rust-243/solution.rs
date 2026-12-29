// La única pieza. Se apaga sólo si las dos entradas están prendidas.
fn nand(a: bool, b: bool) -> bool {
    !(a && b)
}

fn negar(a: bool) -> bool {
    nand(a, a)
}