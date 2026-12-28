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
    todo!("contar los niveles hasta que quede un solo lugar");
    niveles * (caminos - 1)
}