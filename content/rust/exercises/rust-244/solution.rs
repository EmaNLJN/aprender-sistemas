// La única pieza. Se apaga sólo si las dos entradas están prendidas.
fn nand(a: bool, b: bool) -> bool {
    !(a && b)
}

// La que armaste recién.
fn negar(a: bool) -> bool {
    nand(a, a)
}

fn alarma(puerta: bool, ventana: bool) -> bool {
    nand(negar(puerta), negar(ventana))
}