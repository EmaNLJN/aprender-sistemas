fn subidas(temperaturas: &[i32]) -> i32 {
    let mut cuantas = 0;
    for par in temperaturas.windows(2) {
        if par[1] > par[0] {
            cuantas = cuantas + 1;
        }
    }
    cuantas
}