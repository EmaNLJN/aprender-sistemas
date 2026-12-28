fn juntar(a: i32, b: i32) -> i32 {
    (a * 31 + b) % 1009
}

fn raiz_con_una(huella: i32, cuenta: usize, niveles: usize) -> i32 {
    let mut actual = huella;
    let mut vacia = 1;
    let mut lugar = cuenta;
    for _ in 0..niveles {
        if lugar % 2 == 0 {
            actual = juntar(actual, vacia);
        } else {
            actual = juntar(vacia, actual);
        }
        vacia = juntar(vacia, vacia);
        lugar = lugar / 2;
    }
    actual
}