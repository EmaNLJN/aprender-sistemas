fn paradas(estaciones: &[u32], lineas: &[usize], viajes: &[u32]) -> u64 {
    let cantidad = estaciones.len();
    let mut proxima = [cantidad; 20];
    let mut siguiente = vec![[cantidad; 20]; cantidad];
    for estacion in (0..cantidad).rev() {
        siguiente[estacion] = proxima;
        for linea in 0..lineas[estacion] {
            proxima[linea] = estacion;
        }
    }

    let mut total = 0;
    for &destino in viajes {
        let mut lugar = 0;
        for linea in (0..lineas[0]).rev() {
            loop {
                let otra = siguiente[lugar][linea];
                if otra == cantidad || estaciones[otra] > destino {
                    break;
                }
                lugar = otra;
                total += 1;
            }
        }
    }
    total
}
