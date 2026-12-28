fn hasta_la_final(partido: usize) -> i32 {
    let mut lugar = partido;
    let mut cuantos = 0;
    while lugar > 0 {
        lugar = (lugar - 1) / 2;
        cuantos = cuantos + 1;
    }
    cuantos
}