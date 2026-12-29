fn sumar(a: [bool; 8], b: [bool; 8]) -> [bool; 8] {
    let mut total = [false; 8];
    let mut acarreo = false;
    for i in 0..8 {
        let (escribo, me_llevo) = columna(a[i], b[i], acarreo);
        total[i] = escribo;
        acarreo = me_llevo;
    }
    total
}

// La del ejercicio anterior: entrega lo que se escribe y lo que se lleva.
fn columna(a: bool, b: bool, acarreo: bool) -> (bool, bool) {
    let parcial = distintos(a, b);
    let escribo = distintos(parcial, acarreo);
    let me_llevo = alguno(los_dos(a, b), los_dos(parcial, acarreo));
    (escribo, me_llevo)
}

// Ya están hechas: pasan de número a cables, y al revés. Las usan las pruebas.
fn cables(numero: u8) -> [bool; 8] {
    let mut salida = [false; 8];
    let mut queda = numero;
    for i in 0..8 {
        salida[i] = queda % 2 == 1;
        queda = queda / 2;
    }
    salida
}

fn numero(cables: [bool; 8]) -> u8 {
    let mut total = 0;
    let mut vale = 1;
    for cable in cables {
        if cable {
            total = total + vale;
        }
        vale = vale * 2;
    }
    total as u8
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