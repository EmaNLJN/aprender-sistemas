fn repartir(lugares: i32, caminos: i32) -> i32 {
    if lugares % caminos == 0 {
        lugares / caminos
    } else {
        lugares / caminos + 1
    }
}

fn huellas_de_la_prueba(cuentas: i32, caminos: i32) -> i32 {
    let mut lugares = cuentas;
    let mut niveles = 0;
    while lugares > 1 {
        lugares = repartir(lugares, caminos);
        niveles = niveles + 1;
    }
    niveles * (caminos - 1)
}