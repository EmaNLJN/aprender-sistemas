fn juntar(a: i32, b: i32) -> i32 {
    (a * 31 + b) % 1009
}

fn comprobar(huella: i32, pedazo: usize, vecinas: &[i32], raiz: i32) -> bool {
    let mut actual = huella;
    let mut lugar = pedazo;
    for i in 0..vecinas.len() {
        if lugar % 2 == 0 {
            actual = juntar(actual, vecinas[i]);
        } else {
            actual = juntar(vecinas[i], actual);
        }
        lugar = lugar / 2;
    }
    actual == raiz
}