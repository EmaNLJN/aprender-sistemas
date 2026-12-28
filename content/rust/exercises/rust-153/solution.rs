fn rumor(horas: i32) -> i32 {
    let mut personas = 1;
    for _ in 0..horas {
        personas = personas * 2;
    }
    personas
}