fn juntar(a: i32, b: i32) -> i32 {
    (a * 31 + b) % 1009
}

fn comprobar(huella: i32, pedazo: usize, vecinas: &[i32], raiz: i32) -> bool {
    let mut actual = huella;
    let mut lugar = pedazo;
    for i in 0..vecinas.len() {
        todo!("juntar con la vecina, y subir un nivel")
    }
    actual == raiz
}