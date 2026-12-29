fn columna(a: bool, b: bool, acarreo: bool) -> (bool, bool) {
    let parcial = distintos(a, b);
    let escribo = distintos(parcial, acarreo);
    let me_llevo = alguno(los_dos(a, b), los_dos(parcial, acarreo));
    (escribo, me_llevo)
}

// Ya están hechas, todas con nand por dentro.
fn los_dos(a: bool, b: bool) -> bool {
    negar(nand(a, b))
}

fn alguno(a: bool, b: bool) -> bool {
    nand(negar(a), negar(b))
}

fn distintos(a: bool, b: bool) -> bool {
    let medio = nand(a, b);
    nand(nand(a, medio), nand(b, medio))
}

fn negar(a: bool) -> bool {
    nand(a, a)
}

fn nand(a: bool, b: bool) -> bool {
    !(a && b)
}