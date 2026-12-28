fn sellar(anterior: i32, dato: i32) -> i32 {
    (anterior * 31 + dato) % 1009
}

fn buenos(anterior: &[i32], datos: &[i32]) -> usize {
    let mut esperada = 0;
    let mut cuantos = 0;
    while cuantos < datos.len() && anterior[cuantos] == esperada {
        esperada = sellar(anterior[cuantos], datos[cuantos]);
        cuantos = cuantos + 1;
    }
    cuantos
}