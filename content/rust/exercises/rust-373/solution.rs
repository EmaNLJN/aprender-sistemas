fn mayores(edades: &[i32]) -> i32 {
    contar_si(edades, |edad| edad >= 18)
}

fn adolescentes(edades: &[i32]) -> i32 {
    contar_si(edades, |edad| edad >= 13 && edad <= 17)
}

// Ya está hecha: cuenta cuántas edades cumplen la regla que le den.
fn contar_si(edades: &[i32], regla: impl Fn(i32) -> bool) -> i32 {
    let mut cuantas = 0;
    for edad in edades {
        if regla(*edad) {
            cuantas = cuantas + 1;
        }
    }
    cuantas
}