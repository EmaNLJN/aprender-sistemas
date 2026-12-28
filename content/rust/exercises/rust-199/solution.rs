fn cajones(fichas: i32, por_cajon: i32) -> i32 {
    if fichas % por_cajon == 0 {
        fichas / por_cajon
    } else {
        fichas / por_cajon + 1
    }
}

fn niveles(fichas: i32, por_cajon: i32) -> i32 {
    let mut cuantos = cajones(fichas, por_cajon);
    let mut niveles = 1;
    while cuantos > 1 {
        cuantos = cajones(cuantos, por_cajon);
        niveles = niveles + 1;
    }
    niveles
}