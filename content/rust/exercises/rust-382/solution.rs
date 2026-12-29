fn mejor_racha(dias: &[bool]) -> i32 {
    let (_, mejor) = dias.iter().fold((0, 0), |(ahora, mejor), fue| {
        if *fue {
            let seguidos = ahora + 1;
            if seguidos > mejor { (seguidos, seguidos) } else { (seguidos, mejor) }
        } else {
            (0, mejor)
        }
    });
    mejor
}