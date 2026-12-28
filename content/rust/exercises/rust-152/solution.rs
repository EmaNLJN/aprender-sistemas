fn premio(puesto: i32) -> i32 {
    match puesto {
        1 => 100,
        2 => 50,
        3 => 25,
        _ => 0,
    }
}