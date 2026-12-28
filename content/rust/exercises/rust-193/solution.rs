fn paradas_hasta(destino: i32) -> i32 {
    let mut lugar = 0;
    let mut paradas = 0;
    while lugar + 4 <= destino {
        lugar = lugar + 4;
        paradas = paradas + 1;
    }
    while lugar < destino {
        lugar = lugar + 1;
        paradas = paradas + 1;
    }
    paradas
}