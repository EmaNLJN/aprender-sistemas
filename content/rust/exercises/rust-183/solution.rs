fn intentos(secreto: i32) -> i32 {
    let mut desde = 1;
    let mut hasta = 100;
    let mut digo = (desde + hasta) / 2;
    let mut cuantos = 1;
    while digo != secreto && cuantos < 100 {
        if digo < secreto {
            desde = digo + 1;
        } else {
            hasta = digo - 1;
        }
        digo = (desde + hasta) / 2;
        cuantos = cuantos + 1;
    }
    cuantos
}