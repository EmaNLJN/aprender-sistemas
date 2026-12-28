fn intentos(secreto: i32) -> i32 {
    let mut desde = 1;
    let mut hasta = 100;
    let mut digo = (desde + hasta) / 2;
    let mut cuantos = 1;
    while digo != secreto && cuantos < 100 {
        todo!("achicar el rango según la respuesta");
        digo = (desde + hasta) / 2;
        cuantos = cuantos + 1;
    }
    cuantos
}