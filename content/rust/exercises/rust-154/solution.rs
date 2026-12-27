fn saludos(invitados: i32) -> i32 {
    let mut total = 0;
    for presentes in 0..invitados {
        total = total + presentes;
    }
    total
}