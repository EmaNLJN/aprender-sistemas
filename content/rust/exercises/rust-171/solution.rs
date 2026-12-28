fn papa_caliente(ronda: &[i32], pases: i32) -> i32 {
    let mut fila = ronda.to_vec();
    let mut proximo = 0;
    while fila.len() - proximo > 1 {
        for _ in 0..pases {
            fila.push(fila[proximo]);
            proximo = proximo + 1;
        }
        proximo = proximo + 1;
    }
    fila[proximo]
}