fn paradas_con_lineas(numeros: &[i32], lineas: &[i32], buscado: i32) -> i32 {
    let mut lugar = 0;
    let mut paradas = 0;
    let mut nivel = 3;
    while nivel > 0 {
        let mut proxima = lugar + 1;
        while proxima < numeros.len() && numeros[proxima] <= buscado {
            if lineas[proxima] >= nivel {
                lugar = proxima;
                paradas = paradas + 1;
            }
            proxima = proxima + 1;
        }
        nivel = nivel - 1;
    }
    paradas
}