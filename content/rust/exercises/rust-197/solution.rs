fn paradas(lineas: &[i32], destino: usize) -> i32 {
    let mut lugar = 0;
    let mut cuantas = 0;
    let mut nivel = 3;
    while nivel > 0 {
        let mut proxima = lugar + 1;
        while proxima <= destino {
            if lineas[proxima] >= nivel {
                lugar = proxima;
                cuantas = cuantas + 1;
            }
            proxima = proxima + 1;
        }
        nivel = nivel - 1;
    }
    cuantas
}

fn todos_los_viajes(lineas: &[i32]) -> i32 {
    let mut total = 0;
    for destino in 1..lineas.len() {
        total = total + paradas(lineas, destino);
    }
    total
}