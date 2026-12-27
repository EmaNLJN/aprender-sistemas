fn paginas(dias: i32) -> i32 {
    let mut leidas = 0;
    for dia in 0..dias {
        leidas = leidas + 10 + dia;
    }
    leidas
}