// La única pieza. Se apaga sólo si las dos entradas están prendidas.
fn nand(a: bool, b: bool) -> bool {
    !(a && b)
}

fn escalera(abajo: bool, arriba: bool) -> bool {
    let medio = nand(abajo, arriba);
    let izquierda = nand(abajo, medio);
    let derecha = nand(arriba, arriba);
    nand(izquierda, derecha)
}